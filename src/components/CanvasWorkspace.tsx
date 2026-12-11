import React, { useEffect, useRef, useState } from 'react';
import {
  ActiveSelection,
  ActiveTool,
  Point,
  Rect,
  ResolutionPreviewState,
} from '../types/editor';
import {
  floodFillImageData,
  magicWandMask,
  polygonPointsToMask,
} from '../utils/canvasAlgorithms';

interface CanvasWorkspaceProps {
  baseCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  canvasWidth: number;
  canvasHeight: number;
  revision: number;
  zoom: number;
  showGridlines: boolean;
  activeTool: ActiveTool;
  penSize: number;
  tolerance: number;
  color1: string;
  color2: string;
  activeColorSlot: 1 | 2;
  transparentSelection: boolean;
  activeSelection: ActiveSelection | null;
  freeHandRotateActive: boolean;
  resolutionPreview: ResolutionPreviewState | null;
  onCursorMove: (pos: Point | null) => void;
  onScrollChange: (scrollLeft: number, scrollTop: number) => void;
  onCanvasMutated: (pushHistory: boolean) => void;
  onSetSelection: (sel: ActiveSelection | null) => void;
  onCommitSelection: () => void;
  onUpdateResolutionPreview: (next: ResolutionPreviewState | null) => void;
  onCommitResolutionPreview: () => void;
  onPickColor: (hex: string, slot: 1 | 2) => void;
  onZoomStep: (delta: number) => void;
  onExitFreeHandRotate: () => void;
}

export function CanvasWorkspace({
  baseCanvasRef,
  canvasWidth,
  canvasHeight,
  revision,
  zoom,
  showGridlines,
  activeTool,
  penSize,
  tolerance,
  color1,
  color2,
  activeColorSlot,
  transparentSelection,
  activeSelection,
  freeHandRotateActive,
  resolutionPreview,
  onCursorMove,
  onScrollChange,
  onCanvasMutated,
  onSetSelection,
  onCommitSelection,
  onUpdateResolutionPreview,
  onCommitResolutionPreview,
  onPickColor,
  onZoomStep,
  onExitFreeHandRotate,
}: CanvasWorkspaceProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const selectionCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Drawing / dragging interaction state
  const [isDrawing, setIsDrawing] = useState(false);
  const lastPtRef = useRef<Point | null>(null);
  const drawColorRef = useRef<string>(color1);

  // Rectangular / Freeform / Polygon selection drafting
  const [draftRect, setDraftRect] = useState<Rect | null>(null);
  const draftStartRef = useRef<Point | null>(null);
  const [lassoPoints, setLassoPoints] = useState<Point[]>([]);
  const [polygonPoints, setPolygonPoints] = useState<Point[]>([]);

  // Moving active selection or resolution preview
  const dragSelectionRef = useRef<{
    startPt: Point;
    origX: number;
    origY: number;
  } | null>(null);
  const dragPreviewRef = useRef<{
    startPt: Point;
    origX: number;
    origY: number;
  } | null>(null);

  // Freehand rotation handle drag
  const rotatingRef = useRef<{ centerX: number; centerY: number } | null>(null);

  // Inline Text tool overlay
  const [textInputState, setTextInputState] = useState<{
    x: number;
    y: number;
    value: string;
  } | null>(null);

  // Helper: convert mouse event to exact canvas pixel coords
  const eventToCanvasPoint = (e: React.MouseEvent): Point => {
    const el = displayCanvasRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / zoom);
    const y = Math.floor((e.clientY - rect.top) / zoom);
    return {
      x: Math.max(0, Math.min(canvasWidth - 1, x)),
      y: Math.max(0, Math.min(canvasHeight - 1, y)),
    };
  };

  // Sync offscreen selection canvas when activeSelection changes
  useEffect(() => {
    if (!activeSelection) {
      selectionCanvasRef.current = null;
      return;
    }
    const off = document.createElement('canvas');
    off.width = activeSelection.width;
    off.height = activeSelection.height;
    const octx = off.getContext('2d')!;
    const imgCopy = new ImageData(
      new Uint8ClampedArray(activeSelection.imageData.data),
      activeSelection.width,
      activeSelection.height
    );
    if (activeSelection.mask) {
      for (let i = 0; i < activeSelection.mask.length; i++) {
        if (activeSelection.mask[i] === 0) {
          imgCopy.data[i * 4 + 3] = 0;
        }
      }
    }
    if (transparentSelection || activeSelection.transparent) {
      const r2 = parseInt(color2.slice(1, 3), 16);
      const g2 = parseInt(color2.slice(3, 5), 16);
      const b2 = parseInt(color2.slice(5, 7), 16);
      for (let i = 0; i < imgCopy.data.length; i += 4) {
        if (
          Math.abs(imgCopy.data[i] - r2) <= 10 &&
          Math.abs(imgCopy.data[i + 1] - g2) <= 10 &&
          Math.abs(imgCopy.data[i + 2] - b2) <= 10
        ) {
          imgCopy.data[i + 3] = 0;
        }
      }
    }
    octx.putImageData(imgCopy, 0, 0);
    selectionCanvasRef.current = off;
  }, [activeSelection, transparentSelection, color2]);

  // Composite base canvas + active floating selection onto visible display canvas
  useEffect(() => {
    const disp = displayCanvasRef.current;
    const base = baseCanvasRef.current;
    if (!disp || !base) return;
    disp.width = canvasWidth;
    disp.height = canvasHeight;
    const ctx = disp.getContext('2d')!;
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    ctx.drawImage(base, 0, 0);

    if (activeSelection && selectionCanvasRef.current) {
      const sel = activeSelection;
      ctx.save();
      const cx = sel.x + sel.width / 2;
      const cy = sel.y + sel.height / 2;
      ctx.translate(cx, cy);
      ctx.rotate((sel.rotationDeg * Math.PI) / 180);
      ctx.drawImage(
        selectionCanvasRef.current,
        -sel.width / 2,
        -sel.height / 2
      );
      ctx.restore();
    }
  }, [
    baseCanvasRef,
    canvasWidth,
    canvasHeight,
    revision,
    activeSelection,
    transparentSelection,
    color2,
  ]);

  // Reset polygon points when tool changes away from polygon
  useEffect(() => {
    if (activeTool !== 'polygon') {
      setPolygonPoints([]);
    }
  }, [activeTool]);

  const extractRectSelection = (rect: Rect, mask?: Uint8Array) => {
    const base = baseCanvasRef.current;
    if (!base || rect.width < 1 || rect.height < 1) return;
    const ctx = base.getContext('2d')!;
    const imageData = ctx.getImageData(rect.x, rect.y, rect.width, rect.height);

    // Clear extracted area on base canvas using Color 2
    if (!mask) {
      ctx.fillStyle = color2;
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
    } else {
      const baseRegion = ctx.getImageData(
        rect.x,
        rect.y,
        rect.width,
        rect.height
      );
      const r2 = parseInt(color2.slice(1, 3), 16);
      const g2 = parseInt(color2.slice(3, 5), 16);
      const b2 = parseInt(color2.slice(5, 7), 16);
      for (let i = 0; i < mask.length; i++) {
        if (mask[i] === 1) {
          baseRegion.data[i * 4] = r2;
          baseRegion.data[i * 4 + 1] = g2;
          baseRegion.data[i * 4 + 2] = b2;
          baseRegion.data[i * 4 + 3] = 255;
        }
      }
      ctx.putImageData(baseRegion, rect.x, rect.y);
    }

    onSetSelection({
      id: Date.now(),
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      imageData,
      mask,
      rotationDeg: 0,
      transparent: transparentSelection,
    });
    onCanvasMutated(true);
  };

  const commitTextToCanvas = () => {
    if (!textInputState) return;
    const trimmed = textInputState.value;
    setTextInputState(null);
    if (!trimmed.trim()) return;
    const base = baseCanvasRef.current;
    if (!base) return;
    const ctx = base.getContext('2d')!;
    const fontSize = Math.max(14, penSize * 2);
    ctx.save();
    ctx.fillStyle = color1;
    ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", "Segoe UI", sans-serif`;
    ctx.textBaseline = 'top';
    const lines = trimmed.split('\n');
    lines.forEach((line, idx) => {
      ctx.fillText(
        line,
        textInputState.x,
        textInputState.y + idx * fontSize * 1.25
      );
    });
    ctx.restore();
    onCanvasMutated(true);
  };

  const drawBrushLine = (from: Point, to: Point, color: string, size: number) => {
    const base = baseCanvasRef.current;
    if (!base) return;
    const ctx = base.getContext('2d')!;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x + 0.5, from.y + 0.5);
    ctx.lineTo(to.x + 0.5, to.y + 0.5);
    ctx.stroke();
    ctx.restore();
    onCanvasMutated(false);
  };

  // Handle mouse down on canvas surface
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0 && e.button !== 2) return;
    const pt = eventToCanvasPoint(e);

    // 1. Temporary Preview Mode (Select by resolution) takes top priority
    if (resolutionPreview) {
      if (
        pt.x >= resolutionPreview.x &&
        pt.x <= resolutionPreview.x + resolutionPreview.width &&
        pt.y >= resolutionPreview.y &&
        pt.y <= resolutionPreview.y + resolutionPreview.height
      ) {
        dragPreviewRef.current = {
          startPt: pt,
          origX: resolutionPreview.x,
          origY: resolutionPreview.y,
        };
      } else {
        // Center preview around clicked spot while staying inside canvas bounds
        const nx = Math.max(
          0,
          Math.min(
            canvasWidth - resolutionPreview.width,
            Math.round(pt.x - resolutionPreview.width / 2)
          )
        );
        const ny = Math.max(
          0,
          Math.min(
            canvasHeight - resolutionPreview.height,
            Math.round(pt.y - resolutionPreview.height / 2)
          )
        );
        onUpdateResolutionPreview({
          ...resolutionPreview,
          x: nx,
          y: ny,
        });
        dragPreviewRef.current = {
          startPt: pt,
          origX: nx,
          origY: ny,
        };
      }
      return;
    }

    // 2. If active selection exists and user clicks inside it -> drag to move
    if (activeSelection) {
      if (
        pt.x >= activeSelection.x &&
        pt.x <= activeSelection.x + activeSelection.width &&
        pt.y >= activeSelection.y &&
        pt.y <= activeSelection.y + activeSelection.height
      ) {
        dragSelectionRef.current = {
          startPt: pt,
          origX: activeSelection.x,
          origY: activeSelection.y,
        };
        return;
      } else {
        // Clicking outside active selection commits it first
        onCommitSelection();
      }
    }

    // 3. Tool interactions
    if (activeTool === 'pencil' || activeTool === 'eraser') {
      const strokeColor =
        activeTool === 'eraser'
          ? color2
          : e.button === 2
          ? color2
          : color1;
      drawColorRef.current = strokeColor;
      lastPtRef.current = pt;
      setIsDrawing(true);
      drawBrushLine(pt, pt, strokeColor, penSize);
      return;
    }

    if (activeTool === 'fill') {
      const base = baseCanvasRef.current;
      if (!base) return;
      const ctx = base.getContext('2d')!;
      const imgData = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
      const fillCol = e.button === 2 ? color2 : color1;
      const changed = floodFillImageData(
        imgData,
        pt.x,
        pt.y,
        fillCol,
        tolerance
      );
      if (changed) {
        ctx.putImageData(imgData, 0, 0);
        onCanvasMutated(true);
      }
      return;
    }

    if (activeTool === 'eyedropper') {
      const base = baseCanvasRef.current;
      if (!base) return;
      const ctx = base.getContext('2d')!;
      const pixel = ctx.getImageData(pt.x, pt.y, 1, 1).data;
      const hex = `#${[pixel[0], pixel[1], pixel[2]]
        .map((n) => n.toString(16).padStart(2, '0'))
        .join('')}`;
      onPickColor(hex, e.button === 2 ? 2 : activeColorSlot);
      return;
    }

    if (activeTool === 'magnifier') {
      onZoomStep(e.button === 2 ? -0.25 : 0.25);
      return;
    }

    if (activeTool === 'text') {
      if (textInputState) {
        commitTextToCanvas();
      } else {
        setTextInputState({ x: pt.x, y: pt.y, value: '' });
      }
      return;
    }

    if (activeTool === 'rect') {
      draftStartRef.current = pt;
      setDraftRect({ x: pt.x, y: pt.y, width: 1, height: 1 });
      return;
    }

    if (activeTool === 'freeform') {
      setLassoPoints([pt]);
      return;
    }

    if (activeTool === 'polygon') {
      // Double-click or clicking close to first vertex closes polygon
      if (polygonPoints.length >= 3) {
        const first = polygonPoints[0];
        const dist = Math.hypot(pt.x - first.x, pt.y - first.y);
        if (dist <= 10 || e.detail === 2) {
          const res = polygonPointsToMask(
            polygonPoints,
            canvasWidth,
            canvasHeight
          );
          setPolygonPoints([]);
          if (res) {
            extractRectSelection(
              { x: res.x, y: res.y, width: res.width, height: res.height },
              res.mask
            );
          }
          return;
        }
      }
      setPolygonPoints((prev) => [...prev, pt]);
      return;
    }

    if (activeTool === 'wand') {
      const base = baseCanvasRef.current;
      if (!base) return;
      const ctx = base.getContext('2d')!;
      const imgData = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
      const res = magicWandMask(imgData, pt.x, pt.y, tolerance);
      if (res) {
        extractRectSelection(
          { x: res.x, y: res.y, width: res.width, height: res.height },
          res.mask
        );
      }
    }
  };

  // Global window pointer move/up for smooth dragging beyond canvas edge
  useEffect(() => {
    const onWinMouseMove = (e: MouseEvent) => {
      const el = displayCanvasRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const rawX = Math.floor((e.clientX - rect.left) / zoom);
      const rawY = Math.floor((e.clientY - rect.top) / zoom);
      const pt = {
        x: Math.max(0, Math.min(canvasWidth - 1, rawX)),
        y: Math.max(0, Math.min(canvasHeight - 1, rawY)),
      };

      if (rotatingRef.current && activeSelection) {
        const { centerX, centerY } = rotatingRef.current;
        const angleRad = Math.atan2(rawY - centerY, rawX - centerX);
        const deg = (angleRad * 180) / Math.PI + 90;
        const snapped = Math.round(deg * 10) / 10;
        onSetSelection({ ...activeSelection, rotationDeg: snapped });
        return;
      }

      if (dragPreviewRef.current && resolutionPreview) {
        const dx = rawX - dragPreviewRef.current.startPt.x;
        const dy = rawY - dragPreviewRef.current.startPt.y;
        const nx = Math.max(
          0,
          Math.min(
            canvasWidth - resolutionPreview.width,
            dragPreviewRef.current.origX + dx
          )
        );
        const ny = Math.max(
          0,
          Math.min(
            canvasHeight - resolutionPreview.height,
            dragPreviewRef.current.origY + dy
          )
        );
        onUpdateResolutionPreview({
          ...resolutionPreview,
          x: nx,
          y: ny,
        });
        return;
      }

      if (dragSelectionRef.current && activeSelection) {
        const dx = rawX - dragSelectionRef.current.startPt.x;
        const dy = rawY - dragSelectionRef.current.startPt.y;
        onSetSelection({
          ...activeSelection,
          x: dragSelectionRef.current.origX + dx,
          y: dragSelectionRef.current.origY + dy,
        });
        return;
      }

      if (isDrawing && lastPtRef.current) {
        drawBrushLine(lastPtRef.current, pt, drawColorRef.current, penSize);
        lastPtRef.current = pt;
        return;
      }

      if (draftStartRef.current) {
        const sx = draftStartRef.current.x;
        const sy = draftStartRef.current.y;
        const rx = Math.min(sx, pt.x);
        const ry = Math.min(sy, pt.y);
        const rw = Math.max(1, Math.abs(pt.x - sx) + 1);
        const rh = Math.max(1, Math.abs(pt.y - sy) + 1);
        setDraftRect({ x: rx, y: ry, width: rw, height: rh });
        return;
      }

      if (lassoPoints.length > 0 && activeTool === 'freeform') {
        setLassoPoints((prev) => [...prev, pt]);
      }
    };

    const onWinMouseUp = () => {
      if (rotatingRef.current) {
        rotatingRef.current = null;
        return;
      }
      if (dragPreviewRef.current) {
        dragPreviewRef.current = null;
        return;
      }
      if (dragSelectionRef.current) {
        dragSelectionRef.current = null;
        return;
      }
      if (isDrawing) {
        setIsDrawing(false);
        lastPtRef.current = null;
        onCanvasMutated(true);
        return;
      }
      if (draftStartRef.current && draftRect) {
        draftStartRef.current = null;
        const box = draftRect;
        setDraftRect(null);
        if (box.width > 2 && box.height > 2) {
          extractRectSelection(box);
        }
        return;
      }
      if (lassoPoints.length > 3 && activeTool === 'freeform') {
        const pts = lassoPoints;
        setLassoPoints([]);
        const res = polygonPointsToMask(pts, canvasWidth, canvasHeight);
        if (res) {
          extractRectSelection(
            { x: res.x, y: res.y, width: res.width, height: res.height },
            res.mask
          );
        }
      } else if (lassoPoints.length > 0) {
        setLassoPoints([]);
      }
    };

    window.addEventListener('mousemove', onWinMouseMove);
    window.addEventListener('mouseup', onWinMouseUp);
    return () => {
      window.removeEventListener('mousemove', onWinMouseMove);
      window.removeEventListener('mouseup', onWinMouseUp);
    };
  });

  // Enter key completes polygon selection if drafting
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === 'Enter' &&
        activeTool === 'polygon' &&
        polygonPoints.length >= 3
      ) {
        e.preventDefault();
        const res = polygonPointsToMask(
          polygonPoints,
          canvasWidth,
          canvasHeight
        );
        setPolygonPoints([]);
        if (res) {
          extractRectSelection(
            { x: res.x, y: res.y, width: res.width, height: res.height },
            res.mask
          );
        }
      } else if (e.key === 'Escape' && polygonPoints.length > 0) {
        setPolygonPoints([]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const cursorClass =
    activeTool === 'pencil' || activeTool === 'eraser' || activeTool === 'fill'
      ? 'cursor-crosshair'
      : activeTool === 'eyedropper'
      ? 'cursor-copy'
      : activeTool === 'magnifier'
      ? 'cursor-zoom-in'
      : activeTool === 'text'
      ? 'cursor-text'
      : 'cursor-crosshair';

  return (
    <div
      ref={scrollContainerRef}
      onScroll={(e) => {
        const el = e.currentTarget;
        onScrollChange(el.scrollLeft, el.scrollTop);
      }}
      className="flex-1 overflow-auto bg-[#CFD6E5] dark:bg-[#12151A] relative p-4"
    >
      {/* Floating banner for Select by Resolution Temporary Preview Mode */}
      {resolutionPreview && (
        <div className="sticky top-2 left-2 z-20 inline-flex items-center gap-3 px-3 py-1.5 mb-3 bg-[#1E2229] text-white border border-[#3B82F6] shadow-md text-[12px]">
          <span className="font-semibold text-amber-300">
            Select by resolution preview ({resolutionPreview.width} ×{' '}
            {resolutionPreview.height}px)
          </span>
          <span className="opacity-85">
            Drag or use Arrow Keys to position · Enter to commit · Esc to cancel
          </span>
          <button
            type="button"
            onClick={onCommitResolutionPreview}
            className="px-2 py-0.5 bg-[#1979CA] hover:bg-[#156BB5] text-white text-[11px] font-medium cursor-pointer"
          >
            Confirm (Enter)
          </button>
          <button
            type="button"
            onClick={() => onUpdateResolutionPreview(null)}
            className="px-2 py-0.5 bg-[#374151] hover:bg-[#4B5563] text-white text-[11px] cursor-pointer"
          >
            Cancel (Esc)
          </button>
        </div>
      )}

      {/* Floating banner for Free hand Rotation mode */}
      {freeHandRotateActive && activeSelection && (
        <div className="sticky top-2 left-2 z-20 inline-flex items-center gap-3 px-3 py-1.5 mb-3 bg-[#1E2229] text-white border border-[#FFB900] shadow-md text-[12px]">
          <span className="font-semibold text-amber-300">
            Free hand Rotation:
          </span>
          <span className="font-mono-tabular">
            {activeSelection.rotationDeg.toFixed(1)}°
          </span>
          <span className="opacity-80">
            Drag top handle above selection to rotate
          </span>
          <button
            type="button"
            onClick={() => {
              onCommitSelection();
              onExitFreeHandRotate();
            }}
            className="px-2 py-0.5 bg-[#1979CA] hover:bg-[#156BB5] text-white text-[11px] font-medium cursor-pointer"
          >
            Apply
          </button>
        </div>
      )}

      {/* Canvas Container */}
      <div
        className="relative inline-block shadow-[2px_3px_10px_rgba(0,0,0,0.18)] dark:shadow-[2px_3px_14px_rgba(0,0,0,0.55)] border border-[#9DA3AE] dark:border-[#343B46] checkerboard-bg"
        style={{
          width: `${canvasWidth * zoom}px`,
          height: `${canvasHeight * zoom}px`,
        }}
      >
        <canvas
          ref={displayCanvasRef}
          onMouseDown={handleMouseDown}
          onContextMenu={(e) => e.preventDefault()}
          onMouseMove={(e) => {
            onCursorMove(eventToCanvasPoint(e));
          }}
          onMouseLeave={() => onCursorMove(null)}
          style={{
            width: `${canvasWidth * zoom}px`,
            height: `${canvasHeight * zoom}px`,
            imageRendering: zoom >= 2 ? 'pixelated' : 'auto',
          }}
          className={`block ${cursorClass}`}
        />

        {/* Gridlines Overlay */}
        {showGridlines && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundSize: `${Math.max(8, (zoom >= 4 ? 1 : 10) * zoom)}px ${Math.max(
                8,
                (zoom >= 4 ? 1 : 10) * zoom
              )}px`,
              backgroundImage:
                'linear-gradient(to right, rgba(100,116,139,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(100,116,139,0.22) 1px, transparent 1px)',
            }}
          />
        )}

        {/* SVG Overlay for Marching Ants, Lasso, Polygon, Draft Rect, Resolution Preview, and Free-hand Rotation Handle */}
        <svg
          className="pointer-events-none absolute inset-0 overflow-visible"
          width={canvasWidth * zoom}
          height={canvasHeight * zoom}
        >
          {/* Drafting rectangular selection */}
          {draftRect && (
            <rect
              x={draftRect.x * zoom}
              y={draftRect.y * zoom}
              width={draftRect.width * zoom}
              height={draftRect.height * zoom}
              fill="rgba(25, 121, 202, 0.1)"
              stroke="#1979CA"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              className="animate-march"
            />
          )}

          {/* Drafting freeform lasso */}
          {lassoPoints.length > 1 && (
            <polyline
              points={lassoPoints
                .map((p) => `${p.x * zoom},${p.y * zoom}`)
                .join(' ')}
              fill="none"
              stroke="#1979CA"
              strokeWidth={1.5}
              strokeDasharray="4 4"
              className="animate-march"
            />
          )}

          {/* Drafting polygon selection */}
          {polygonPoints.length > 0 && (
            <>
              <polyline
                points={polygonPoints
                  .map((p) => `${p.x * zoom},${p.y * zoom}`)
                  .join(' ')}
                fill="none"
                stroke="#1979CA"
                strokeWidth={1.5}
                strokeDasharray="4 4"
              />
              {polygonPoints.map((p, idx) => (
                <circle
                  key={idx}
                  cx={p.x * zoom}
                  cy={p.y * zoom}
                  r={idx === 0 ? 5 : 3}
                  fill={idx === 0 ? '#FFB900' : '#1979CA'}
                  stroke="#ffffff"
                  strokeWidth={1}
                />
              ))}
            </>
          )}

          {/* Active committed selection outline & optional Free hand Rotation handle */}
          {activeSelection && (
            <g
              transform={`translate(${
                (activeSelection.x + activeSelection.width / 2) * zoom
              }, ${(activeSelection.y + activeSelection.height / 2) * zoom}) rotate(${
                activeSelection.rotationDeg
              })`}
            >
              <rect
                x={(-activeSelection.width / 2) * zoom}
                y={(-activeSelection.height / 2) * zoom}
                width={activeSelection.width * zoom}
                height={activeSelection.height * zoom}
                fill="none"
                stroke="#ffffff"
                strokeWidth={1.5}
              />
              <rect
                x={(-activeSelection.width / 2) * zoom}
                y={(-activeSelection.height / 2) * zoom}
                width={activeSelection.width * zoom}
                height={activeSelection.height * zoom}
                fill="none"
                stroke="#111827"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                className="animate-march"
              />

              {freeHandRotateActive && (
                <>
                  <line
                    x1={0}
                    y1={(-activeSelection.height / 2) * zoom}
                    x2={0}
                    y2={(-activeSelection.height / 2) * zoom - 28}
                    stroke="#1979CA"
                    strokeWidth={1.5}
                  />
                  <circle
                    cx={0}
                    cy={(-activeSelection.height / 2) * zoom - 34}
                    r={8}
                    fill="#FFB900"
                    stroke="#1E1E1E"
                    strokeWidth={1.5}
                    className="pointer-events-auto cursor-grab"
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      rotatingRef.current = {
                        centerX: activeSelection.x + activeSelection.width / 2,
                        centerY: activeSelection.y + activeSelection.height / 2,
                      };
                    }}
                  />
                </>
              )}
            </g>
          )}

          {/* Temporary Preview Mode (Select by resolution) */}
          {resolutionPreview && (
            <g>
              <rect
                x={resolutionPreview.x * zoom}
                y={resolutionPreview.y * zoom}
                width={resolutionPreview.width * zoom}
                height={resolutionPreview.height * zoom}
                fill="rgba(25, 121, 202, 0.14)"
                stroke="#FFFFFF"
                strokeWidth={2}
              />
              <rect
                x={resolutionPreview.x * zoom}
                y={resolutionPreview.y * zoom}
                width={resolutionPreview.width * zoom}
                height={resolutionPreview.height * zoom}
                fill="none"
                stroke="#FFB900"
                strokeWidth={2}
                strokeDasharray="6 4"
                className="animate-march"
              />
            </g>
          )}
        </svg>

        {/* Inline Text Input Box */}
        {textInputState && (
          <textarea
            autoFocus
            value={textInputState.value}
            onChange={(e) =>
              setTextInputState({ ...textInputState, value: e.target.value })
            }
            onBlur={commitTextToCanvas}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                commitTextToCanvas();
              } else if (e.key === 'Escape') {
                setTextInputState(null);
              }
            }}
            placeholder="Type text..."
            style={{
              left: `${textInputState.x * zoom}px`,
              top: `${textInputState.y * zoom}px`,
              color: color1,
              fontSize: `${Math.max(14, penSize * 2) * zoom}px`,
            }}
            className="absolute z-20 min-w-[140px] min-h-[36px] p-1 border border-dashed border-[#1979CA] bg-white/80 dark:bg-black/50 outline-none resize font-semibold leading-tight"
          />
        )}
      </div>
    </div>
  );
}
