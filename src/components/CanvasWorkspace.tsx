import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ActiveSelection,
  ActiveTool,
  BrushType,
  EditorLayer,
  Point,
  Rect,
  ResolutionPreviewState,
  TextMeta,
  TextureStyle,
} from '../types/editor';
import {
  getPatternScaleFromPenSize,
  resolveBaseHexColor,
} from '../constants/palette';
import {
  floodFillImageData,
  hexToRgb,
  magicWandMask,
  polygonPointsToMask,
} from '../utils/canvasAlgorithms';
import { renderBrushStrokeSegment } from '../utils/brushEngine';
import { renderShapeToCanvas } from '../utils/shapesCatalog';
import { compositeLayersToCanvas, traceMaskContourSvgPath } from '../utils/contourAndPsd';
import {
  collectSnapTargets,
  SnapGuidesState,
  snapMoveRect,
  snapPointToTargets,
  snapResizeEdges,
} from '../utils/snapGuides';

export interface TextInputState {
  x: number;
  y: number;
  value: string;
  editingLayerId?: string;
}

interface CanvasWorkspaceProps {
  layers: EditorLayer[];
  activeLayerId: string;
  canvasWidth: number;
  canvasHeight: number;
  transparentCanvas: boolean;
  revision: number;
  zoom: number;
  showGridlines: boolean;
  activeTool: ActiveTool;
  activeBrush: BrushType;
  activeShapeId: string;
  outlineStyle: TextureStyle;
  fillStyle: TextureStyle;
  penSize: number;
  tolerance: number;
  color1: string;
  color2: string;
  activeColorSlot: 1 | 2;
  transparentSelection: boolean;
  activeSelection: ActiveSelection | null;
  pendingLayerTransformIds: string[];
  freeHandRotateActive: boolean;
  resolutionPreview: ResolutionPreviewState | null;
  textStyle: Omit<TextMeta, 'content' | 'color1' | 'color2'>;
  textInputState: TextInputState | null;
  onChangeTextInputState: (next: TextInputState | null) => void;
  lockedNotice: string | null;
  onShowLockedNotice: (msg: string) => void;
  onClearLockedNotice: () => void;
  onCursorMove: (pos: Point | null) => void;
  onScrollChange: (scrollLeft: number, scrollTop: number) => void;
  onLayerMutated: (pushHistory: boolean) => void;
  onEnsureDrawableLayer: () => EditorLayer | null;
  onUnlockActiveLayer: () => void;
  onBeginSelectionBackup: () => void;
  onSetSelection: (sel: ActiveSelection | null) => void;
  onCommitSelection: () => void;
  onCancelSelection: () => void;
  onFinalizeSelectionBeforeWand: () => void;
  onCreateShapeLayer: (rect: Rect) => void;
  onStartMoveLayers: (targetIds: string[]) => void;
  onUpdateTransformLayers: (
    updater: (layer: EditorLayer) => EditorLayer,
    targetIds: string[]
  ) => void;
  onCommitLayerTransform: () => void;
  onCancelLayerTransform: () => void;
  onCommitTextLayer: (
    x: number,
    y: number,
    content: string,
    editingLayerId?: string
  ) => void;
  onStartEditTextLayer: (layer: EditorLayer) => void;
  onUpdateResolutionPreview: (next: ResolutionPreviewState | null) => void;
  onCommitResolutionPreview: () => void;
  onPickColor: (hex: string, slot: 1 | 2) => void;
  onSetZoom: (nextZoom: number) => void;
  onExitFreeHandRotate: () => void;
  onDropFiles: (files: FileList) => void;
}

type HandleDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

const ROTATE_CURSOR = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none' stroke='%23111827' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'><path d='M21 12a9 9 0 1 1-2.64-6.36'/><polyline points='21 3 21 9 15 9'/></svg>") 12 12, grab`;

const HANDLE_CURSORS: Record<HandleDir, string> = {
  nw: 'nwse-resize',
  se: 'nwse-resize',
  ne: 'nesw-resize',
  sw: 'nesw-resize',
  n: 'ns-resize',
  s: 'ns-resize',
  e: 'ew-resize',
  w: 'ew-resize',
};

function snapRotationDeg(rawDeg: number, fineMode: boolean): number {
  let deg = rawDeg;
  while (deg > 180) deg -= 360;
  while (deg <= -180) deg += 360;
  if (fineMode) return Math.round(deg);
  return Math.round(deg / 15) * 15;
}

function canvasPointToLayerPixel(pt: Point, layer: EditorLayer): Point | null {
  const bufW = layer.canvas.width;
  const bufH = layer.canvas.height;
  const dispW = Math.max(1, layer.width);
  const dispH = Math.max(1, layer.height);
  if (bufW < 1 || bufH < 1) return null;

  const degWrapped = ((layer.rotationDeg % 360) + 360) % 360;
  const isZeroRot = degWrapped < 0.001 || degWrapped > 359.999;

  if (isZeroRot && dispW === bufW && dispH === bufH) {
    const lx = Math.floor(pt.x - layer.x);
    const ly = Math.floor(pt.y - layer.y);
    if (lx < 0 || ly < 0 || lx >= bufW || ly >= bufH) return null;
    return { x: lx, y: ly };
  }

  const cx = layer.x + dispW / 2;
  const cy = layer.y + dispH / 2;
  const px = pt.x + 0.5 - cx;
  const py = pt.y + 0.5 - cy;
  const rad = (-layer.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const localX = px * cos - py * sin + dispW / 2;
  const localY = px * sin + py * cos + dispH / 2;

  if (localX < 0 || localY < 0 || localX >= dispW || localY >= dispH) {
    return null;
  }

  const lx = Math.floor((localX / dispW) * bufW);
  const ly = Math.floor((localY / dispH) * bufH);
  if (lx < 0 || ly < 0 || lx >= bufW || ly >= bufH) return null;
  return { x: lx, y: ly };
}

export function CanvasWorkspace({
  layers,
  activeLayerId,
  canvasWidth,
  canvasHeight,
  transparentCanvas,
  revision,
  zoom,
  showGridlines,
  activeTool,
  activeBrush,
  activeShapeId,
  outlineStyle,
  fillStyle,
  penSize,
  tolerance,
  color1,
  color2,
  activeColorSlot,
  transparentSelection,
  activeSelection,
  pendingLayerTransformIds,
  freeHandRotateActive,
  resolutionPreview,
  textStyle,
  textInputState,
  onChangeTextInputState,
  lockedNotice,
  onShowLockedNotice,
  onClearLockedNotice,
  onCursorMove,
  onScrollChange,
  onLayerMutated,
  onEnsureDrawableLayer,
  onUnlockActiveLayer,
  onBeginSelectionBackup,
  onSetSelection,
  onCommitSelection,
  onCancelSelection,
  onFinalizeSelectionBeforeWand,
  onCreateShapeLayer,
  onStartMoveLayers,
  onUpdateTransformLayers,
  onCommitLayerTransform,
  onCancelLayerTransform,
  onCommitTextLayer,
  onStartEditTextLayer,
  onUpdateResolutionPreview,
  onCommitResolutionPreview,
  onPickColor,
  onSetZoom,
  onExitFreeHandRotate,
  onDropFiles,
}: CanvasWorkspaceProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement>(null);
  const selectionCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const shapePreviewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [isDragOver, setIsDragOver] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [isZoomOutModifier, setIsZoomOutModifier] = useState(false);
  const [snapGuides, setSnapGuides] = useState<SnapGuidesState>({ x: [], y: [] });

  const panDragRef = useRef<{
    startClientX: number;
    startClientY: number;
    startScrollLeft: number;
    startScrollTop: number;
  } | null>(null);

  // Cursor-anchored Magnifier scrub & click zoom refs
  const magnifierDragRef = useRef<{
    startClientX: number;
    startClientY: number;
    startZoom: number;
    anchorCanvasX: number;
    anchorCanvasY: number;
    viewX: number;
    viewY: number;
    padLeft: number;
    padTop: number;
    moved: boolean;
    altOrShift: boolean;
    isRightClick: boolean;
  } | null>(null);

  const pendingZoomAnchorRef = useRef<{
    anchorCanvasX: number;
    anchorCanvasY: number;
    viewX: number;
    viewY: number;
    padLeft: number;
    padTop: number;
  } | null>(null);

  // Live text box drag state
  const textDragRef = useRef<{
    startPt: Point;
    origX: number;
    origY: number;
    width: number;
    height: number;
  } | null>(null);

  // Drawing / stroke state
  const [isDrawing, setIsDrawing] = useState(false);
  const activeDrawLayerRef = useRef<EditorLayer | null>(null);
  const lastPtRef = useRef<Point | null>(null);
  const drawColorRef = useRef<string>(color1);
  const isErasingRef = useRef<boolean>(false);

  // Drafting selection or shape bounding box
  const [draftRect, setDraftRect] = useState<Rect | null>(null);
  const draftStartRef = useRef<Point | null>(null);
  const [draftShapeRect, setDraftShapeRect] = useState<Rect | null>(null);
  const shapeStartRef = useRef<Point | null>(null);
  const [lassoPoints, setLassoPoints] = useState<Point[]>([]);
  const [polygonPoints, setPolygonPoints] = useState<Point[]>([]);

  // Transform / Move / Resize / Rotate interaction refs
  const dragMoveRef = useRef<{
    kind: 'selection' | 'layers' | 'preview';
    startPt: Point;
    origX: number;
    origY: number;
    origBoxW?: number;
    origBoxH?: number;
    origLayers?: { id: string; x: number; y: number }[];
  } | null>(null);

  const resizeHandleRef = useRef<{
    kind: 'selection' | 'layers';
    dir: HandleDir;
    startClientX: number;
    startClientY: number;
    origBox: Rect;
    rotationDeg: number;
    origLayers?: { id: string; x: number; y: number; width: number; height: number }[];
  } | null>(null);

  const rotatingRef = useRef<{
    kind: 'selection' | 'layers';
    centerX: number;
    centerY: number;
    startPointerAngle: number;
    origRotation: number;
    origLayers?: { id: string; rotationDeg: number; cx: number; cy: number; x: number; y: number; width: number; height: number }[];
  } | null>(null);

  const [liveAngleReadout, setLiveAngleReadout] = useState<{
    deg: number;
    fine: boolean;
  } | null>(null);

  const activeLayer = useMemo(
    () => layers.find((l) => l.id === activeLayerId) || layers[layers.length - 1],
    [layers, activeLayerId]
  );

  // Compute aggregate bounding box for pendingLayerTransformIds
  const layerTransformBox = useMemo(() => {
    if (activeSelection || pendingLayerTransformIds.length === 0) return null;
    const targets = layers.filter(
      (l) => pendingLayerTransformIds.includes(l.id) && !l.locked
    );
    if (targets.length === 0) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const t of targets) {
      minX = Math.min(minX, t.x);
      minY = Math.min(minY, t.y);
      maxX = Math.max(maxX, t.x + t.width);
      maxY = Math.max(maxY, t.y + t.height);
    }
    return {
      x: minX,
      y: minY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY),
      rotationDeg: targets.length === 1 ? targets[0].rotationDeg : 0,
      targets,
    };
  }, [activeSelection, pendingLayerTransformIds, layers]);

  const activeTransformBox = activeSelection
    ? {
        kind: 'selection' as const,
        x: activeSelection.x,
        y: activeSelection.y,
        width: activeSelection.displayWidth,
        height: activeSelection.displayHeight,
        rotationDeg: activeSelection.rotationDeg,
      }
    : layerTransformBox
    ? {
        kind: 'layers' as const,
        x: layerTransformBox.x,
        y: layerTransformBox.y,
        width: layerTransformBox.width,
        height: layerTransformBox.height,
        rotationDeg: layerTransformBox.rotationDeg,
      }
    : null;

  // Auto-focus live text box whenever opened or switching edited layer
  useEffect(() => {
    if (textInputState && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [textInputState?.editingLayerId, Boolean(textInputState)]);

  // Keep cursor-anchored zoom pinned under cursor synchronously after zoom updates
  useLayoutEffect(() => {
    const anchor = pendingZoomAnchorRef.current;
    const sc = scrollContainerRef.current;
    if (!anchor || !sc) return;
    sc.scrollLeft = Math.max(0, anchor.padLeft + anchor.anchorCanvasX * zoom - anchor.viewX);
    sc.scrollTop = Math.max(0, anchor.padTop + anchor.anchorCanvasY * zoom - anchor.viewY);
    pendingZoomAnchorRef.current = null;
  }, [zoom]);

  // Track modifier keys for Magnifier cursor feedback & Alt snap bypass
  useEffect(() => {
    const onModKey = (e: KeyboardEvent) => {
      setIsZoomOutModifier(e.altKey || e.shiftKey);
      if (
        e.altKey &&
        (dragMoveRef.current ||
          resizeHandleRef.current ||
          shapeStartRef.current ||
          textDragRef.current)
      ) {
        setSnapGuides({ x: [], y: [] });
      }
    };
    const onBlur = () => setIsZoomOutModifier(false);
    window.addEventListener('keydown', onModKey);
    window.addEventListener('keyup', onModKey);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onModKey);
      window.removeEventListener('keyup', onModKey);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  // Helper: convert mouse event to canvas pixel coords
  const eventToCanvasPoint = (e: React.MouseEvent | MouseEvent, clamp = true): Point => {
    const el = displayCanvasRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    const rawX = Math.floor((e.clientX - rect.left) / zoom);
    const rawY = Math.floor((e.clientY - rect.top) / zoom);
    if (!clamp) return { x: rawX, y: rawY };
    return {
      x: Math.max(0, Math.min(canvasWidth - 1, rawX)),
      y: Math.max(0, Math.min(canvasHeight - 1, rawY)),
    };
  };

  // Sync offscreen selection canvas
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
      const { r: r2, g: g2, b: b2 } = hexToRgb(color2);
      for (let i = 0; i < imgCopy.data.length; i += 4) {
        if (
          imgCopy.data[i + 3] > 0 &&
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

  // Composite all visible layers + active floating selection + drafting shape onto display canvas
  useEffect(() => {
    const disp = displayCanvasRef.current;
    if (!disp) return;
    disp.width = canvasWidth;
    disp.height = canvasHeight;
    const ctx = disp.getContext('2d')!;
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    const layersToComposite = textInputState?.editingLayerId
      ? layers.filter((l) => l.id !== textInputState.editingLayerId)
      : layers;
    const comp = compositeLayersToCanvas(canvasWidth, canvasHeight, layersToComposite);
    ctx.drawImage(comp, 0, 0);

    if (activeSelection && selectionCanvasRef.current) {
      const sel = activeSelection;
      ctx.save();
      const cx = sel.x + sel.displayWidth / 2;
      const cy = sel.y + sel.displayHeight / 2;
      ctx.translate(cx, cy);
      ctx.rotate((sel.rotationDeg * Math.PI) / 180);
      ctx.drawImage(
        selectionCanvasRef.current,
        -sel.displayWidth / 2,
        -sel.displayHeight / 2,
        sel.displayWidth,
        sel.displayHeight
      );
      ctx.restore();
    }

    if (draftShapeRect && draftShapeRect.width > 1 && draftShapeRect.height > 1) {
      const shapeCanvas = renderShapeToCanvas(
        activeShapeId,
        draftShapeRect.width,
        draftShapeRect.height,
        outlineStyle,
        fillStyle,
        penSize,
        color1,
        color2
      );
      shapePreviewCanvasRef.current = shapeCanvas;
      ctx.drawImage(shapeCanvas, draftShapeRect.x, draftShapeRect.y);
    }
  }, [
    layers,
    canvasWidth,
    canvasHeight,
    revision,
    activeSelection,
    transparentSelection,
    draftShapeRect,
    activeShapeId,
    outlineStyle,
    fillStyle,
    penSize,
    color1,
    color2,
    textInputState?.editingLayerId,
  ]);

  useEffect(() => {
    if (activeTool !== 'polygon') setPolygonPoints([]);
  }, [activeTool]);

  const extractRectSelection = (
    rect: Rect,
    mask?: Uint8Array,
    preserveModified = false
  ) => {
    if (!activeLayer) return;
    if (activeLayer.locked) {
      onShowLockedNotice(
        `Layer "${activeLayer.name}" is locked — unlock it in Layers before selecting or modifying pixels.`
      );
      return;
    }
    if (rect.width < 1 || rect.height < 1) return;

    // Exact intersection between selection rect and active layer bounds
    const startX = Math.max(activeLayer.x, rect.x);
    const startY = Math.max(activeLayer.y, rect.y);
    const endX = Math.min(activeLayer.x + activeLayer.canvas.width, rect.x + rect.width);
    const endY = Math.min(activeLayer.y + activeLayer.canvas.height, rect.y + rect.height);
    const lx = Math.round(startX - activeLayer.x);
    const ly = Math.round(startY - activeLayer.y);
    const maxW = Math.round(endX - startX);
    const maxH = Math.round(endY - startY);
    if (maxW < 1 || maxH < 1) return;

    // Snapshot pre-selection layer state BEFORE lifting/clearing pixels so Esc restores intact
    onBeginSelectionBackup();

    const lctx = activeLayer.canvas.getContext('2d')!;
    const imageData = lctx.getImageData(lx, ly, maxW, maxH);
    const shouldClearTransparent =
      transparentCanvas || activeLayer.kind !== 'canvas';

    const maskOffsetX = Math.max(0, Math.round(startX - rect.x));
    const maskOffsetY = Math.max(0, Math.round(startY - rect.y));
    let clippedMask = mask;
    if (
      mask &&
      (maxW !== rect.width ||
        maxH !== rect.height ||
        maskOffsetX !== 0 ||
        maskOffsetY !== 0)
    ) {
      clippedMask = new Uint8Array(maxW * maxH);
      for (let y = 0; y < maxH; y++) {
        for (let x = 0; x < maxW; x++) {
          clippedMask[y * maxW + x] =
            mask[(y + maskOffsetY) * rect.width + (x + maskOffsetX)];
        }
      }
    }

    if (!clippedMask) {
      if (shouldClearTransparent) {
        lctx.clearRect(lx, ly, maxW, maxH);
      } else {
        lctx.fillStyle = resolveBaseHexColor(color2);
        lctx.fillRect(lx, ly, maxW, maxH);
      }
    } else {
      const baseRegion = lctx.getImageData(lx, ly, maxW, maxH);
      const { r: r2, g: g2, b: b2 } = hexToRgb(color2);
      for (let i = 0; i < clippedMask.length; i++) {
        if (clippedMask[i] === 1) {
          if (shouldClearTransparent) {
            baseRegion.data[i * 4] = 0;
            baseRegion.data[i * 4 + 1] = 0;
            baseRegion.data[i * 4 + 2] = 0;
            baseRegion.data[i * 4 + 3] = 0;
          } else {
            baseRegion.data[i * 4] = r2;
            baseRegion.data[i * 4 + 1] = g2;
            baseRegion.data[i * 4 + 2] = b2;
            baseRegion.data[i * 4 + 3] = 255;
          }
        }
      }
      lctx.putImageData(baseRegion, lx, ly);
    }

    const contourPath = clippedMask
      ? traceMaskContourSvgPath(clippedMask, maxW, maxH, 1)
      : undefined;

    onSetSelection({
      id: Date.now(),
      layerId: activeLayer.id,
      x: activeLayer.x + lx,
      y: activeLayer.y + ly,
      width: maxW,
      height: maxH,
      displayWidth: maxW,
      displayHeight: maxH,
      imageData,
      mask: clippedMask,
      contourPath,
      rotationDeg: 0,
      transparent: transparentSelection,
      modified: preserveModified,
    });
    onLayerMutated(false);
  };

  const commitTextOverlay = () => {
    if (!textInputState) return;
    const state = textInputState;
    onChangeTextInputState(null);
    if (!state.value.trim()) return;
    onCommitTextLayer(state.x, state.y, state.value, state.editingLayerId);
  };

  const cancelTextOverlay = () => {
    onChangeTextInputState(null);
  };

  const strokeOnLayer = (
    layer: EditorLayer,
    from: Point,
    to: Point,
    color: string,
    size: number,
    erase: boolean
  ) => {
    const ctx = layer.canvas.getContext('2d')!;
    const lf = { x: from.x - layer.x, y: from.y - layer.y };
    const lt = { x: to.x - layer.x, y: to.y - layer.y };
    const shouldEraseAlpha = erase && (transparentCanvas || layer.kind !== 'canvas');

    if (shouldEraseAlpha) {
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth = Math.max(2, size);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(lf.x + 0.5, lf.y + 0.5);
      ctx.lineTo(lt.x + 0.5, lt.y + 0.5);
      ctx.stroke();
      ctx.restore();
    } else {
      const brush: BrushType =
        activeTool === 'brush' && !erase ? activeBrush : 'standard';
      renderBrushStrokeSegment(ctx, lf, lt, color, size, brush);
    }
    onLayerMutated(false);
  };

  // Start outside-corner rotation helper
  const startRotationInteraction = (
    e: React.MouseEvent,
    kind: 'selection' | 'layers'
  ) => {
    e.stopPropagation();
    if (!activeTransformBox) return;
    const rawPt = eventToCanvasPoint(e, false);
    const centerX = activeTransformBox.x + activeTransformBox.width / 2;
    const centerY = activeTransformBox.y + activeTransformBox.height / 2;
    const startPointerAngle =
      (Math.atan2(rawPt.y - centerY, rawPt.x - centerX) * 180) / Math.PI;

    rotatingRef.current = {
      kind,
      centerX,
      centerY,
      startPointerAngle,
      origRotation: activeTransformBox.rotationDeg,
      origLayers:
        kind === 'layers' && layerTransformBox
          ? layerTransformBox.targets.map((l) => ({
              id: l.id,
              rotationDeg: l.rotationDeg,
              cx: l.x + l.width / 2,
              cy: l.y + l.height / 2,
              x: l.x,
              y: l.y,
              width: l.width,
              height: l.height,
            }))
          : undefined,
    };
    setLiveAngleReadout({
      deg: Math.round(activeTransformBox.rotationDeg),
      fine: e.shiftKey,
    });
  };

  // Start resize handle interaction
  const startResizeInteraction = (
    e: React.MouseEvent,
    dir: HandleDir,
    kind: 'selection' | 'layers'
  ) => {
    e.stopPropagation();
    if (!activeTransformBox) return;
    resizeHandleRef.current = {
      kind,
      dir,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origBox: {
        x: activeTransformBox.x,
        y: activeTransformBox.y,
        width: activeTransformBox.width,
        height: activeTransformBox.height,
      },
      rotationDeg: activeTransformBox.rotationDeg,
      origLayers:
        kind === 'layers' && layerTransformBox
          ? layerTransformBox.targets.map((l) => ({
              id: l.id,
              x: l.x,
              y: l.y,
              width: l.width,
              height: l.height,
            }))
          : undefined,
    };
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    const pt = eventToCanvasPoint(e);
    // Double-clicking an existing Text layer re-opens its live editable text box
    for (let i = layers.length - 1; i >= 0; i--) {
      const l = layers[i];
      if (!l.visible || l.kind !== 'text' || !l.textMeta) continue;
      if (pt.x >= l.x && pt.x <= l.x + l.width && pt.y >= l.y && pt.y <= l.y + l.height) {
        if (l.locked) {
          onShowLockedNotice(
            `Layer "${l.name}" is locked — unlock it in Layers before editing text.`
          );
          return;
        }
        onStartEditTextLayer(l);
        onChangeTextInputState({
          x: l.x,
          y: l.y,
          value: l.textMeta.content,
          editingLayerId: l.id,
        });
        return;
      }
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0 && e.button !== 2) return;
    const pt = eventToCanvasPoint(e);

    // 1. Select by Resolution Temporary Preview Mode
    if (resolutionPreview) {
      if (
        pt.x >= resolutionPreview.x &&
        pt.x <= resolutionPreview.x + resolutionPreview.width &&
        pt.y >= resolutionPreview.y &&
        pt.y <= resolutionPreview.y + resolutionPreview.height
      ) {
        dragMoveRef.current = {
          kind: 'preview',
          startPt: pt,
          origX: resolutionPreview.x,
          origY: resolutionPreview.y,
        };
      } else {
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
        onUpdateResolutionPreview({ ...resolutionPreview, x: nx, y: ny });
        dragMoveRef.current = { kind: 'preview', startPt: pt, origX: nx, origY: ny };
      }
      return;
    }

    // 2. Pan / Hand Tool (scrolls viewport smoothly across large canvases)
    if (activeTool === 'pan') {
      const sc = scrollContainerRef.current;
      if (sc) {
        panDragRef.current = {
          startClientX: e.clientX,
          startClientY: e.clientY,
          startScrollLeft: sc.scrollLeft,
          startScrollTop: sc.scrollTop,
        };
        setIsPanning(true);
      }
      return;
    }

    // 3. Active Selection Drag Move (Magic Wand computes new/boolean selection on click instead)
    if (activeSelection && activeTool !== 'wand') {
      if (
        pt.x >= activeSelection.x &&
        pt.x <= activeSelection.x + activeSelection.displayWidth &&
        pt.y >= activeSelection.y &&
        pt.y <= activeSelection.y + activeSelection.displayHeight
      ) {
        dragMoveRef.current = {
          kind: 'selection',
          startPt: pt,
          origX: activeSelection.x,
          origY: activeSelection.y,
        };
        return;
      } else {
        onCommitSelection();
      }
    }

    // 4. Pending Layer Transform Drag Move
    if (layerTransformBox) {
      if (
        pt.x >= layerTransformBox.x &&
        pt.x <= layerTransformBox.x + layerTransformBox.width &&
        pt.y >= layerTransformBox.y &&
        pt.y <= layerTransformBox.y + layerTransformBox.height
      ) {
        dragMoveRef.current = {
          kind: 'layers',
          startPt: pt,
          origX: layerTransformBox.x,
          origY: layerTransformBox.y,
          origBoxW: layerTransformBox.width,
          origBoxH: layerTransformBox.height,
          origLayers: layerTransformBox.targets.map((l) => ({
            id: l.id,
            x: l.x,
            y: l.y,
          })),
        };
        return;
      } else {
        onCommitLayerTransform();
        return;
      }
    }

    // 5. Move Tool (Home > Image > Move): moves active or checked unlocked layers
    if (activeTool === 'move') {
      const checkedTargets = layers.filter((l) => l.checked);
      const targets =
        checkedTargets.length > 0 ? checkedTargets : activeLayer ? [activeLayer] : [];
      const lockedTarget = targets.find((l) => l.locked);
      if (lockedTarget) {
        onShowLockedNotice(
          `Layer "${lockedTarget.name}" is locked — unlock it in Layers to move or transform.`
        );
        return;
      }
      if (targets.length === 0) return;
      const ids = targets.map((l) => l.id);
      onStartMoveLayers(ids);
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const t of targets) {
        minX = Math.min(minX, t.x);
        minY = Math.min(minY, t.y);
        maxX = Math.max(maxX, t.x + t.width);
        maxY = Math.max(maxY, t.y + t.height);
      }
      dragMoveRef.current = {
        kind: 'layers',
        startPt: pt,
        origX: minX,
        origY: minY,
        origBoxW: Math.max(1, maxX - minX),
        origBoxH: Math.max(1, maxY - minY),
        origLayers: targets.map((l) => ({
          id: l.id,
          x: l.x,
          y: l.y,
        })),
      };
      return;
    }

    // 6. Drawing Tools (Strict layer lock enforcement)
    if (activeTool === 'pencil' || activeTool === 'brush' || activeTool === 'eraser') {
      const targetLayer = onEnsureDrawableLayer();
      if (!targetLayer) return;
      const erase = activeTool === 'eraser';
      const strokeColor = erase ? color2 : e.button === 2 ? color2 : color1;
      activeDrawLayerRef.current = targetLayer;
      drawColorRef.current = strokeColor;
      isErasingRef.current = erase;
      lastPtRef.current = pt;
      setIsDrawing(true);
      strokeOnLayer(targetLayer, pt, pt, strokeColor, penSize, erase);
      return;
    }

    if (activeTool === 'fill') {
      const targetLayer = onEnsureDrawableLayer();
      if (!targetLayer) return;
      const localPt = canvasPointToLayerPixel(pt, targetLayer);
      if (!localPt) return;
      const lctx = targetLayer.canvas.getContext('2d')!;
      const imgData = lctx.getImageData(
        0,
        0,
        targetLayer.canvas.width,
        targetLayer.canvas.height
      );
      const fillCol = e.button === 2 ? color2 : color1;
      if (
        floodFillImageData(
          imgData,
          localPt.x,
          localPt.y,
          fillCol,
          tolerance,
          getPatternScaleFromPenSize(penSize)
        )
      ) {
        lctx.putImageData(imgData, 0, 0);
        onLayerMutated(true);
      }
      return;
    }

    if (activeTool === 'eyedropper') {
      const disp = displayCanvasRef.current;
      if (!disp) return;
      const pixel = disp.getContext('2d')!.getImageData(pt.x, pt.y, 1, 1).data;
      const hex = `#${[pixel[0], pixel[1], pixel[2]]
        .map((n) => n.toString(16).padStart(2, '0'))
        .join('')}`;
      onPickColor(hex, e.button === 2 ? 2 : activeColorSlot);
      return;
    }

    if (activeTool === 'magnifier') {
      const sc = scrollContainerRef.current;
      const el = displayCanvasRef.current;
      if (sc && el) {
        const scRect = sc.getBoundingClientRect();
        const cRect = el.getBoundingClientRect();
        magnifierDragRef.current = {
          startClientX: e.clientX,
          startClientY: e.clientY,
          startZoom: zoom,
          anchorCanvasX: (e.clientX - cRect.left) / zoom,
          anchorCanvasY: (e.clientY - cRect.top) / zoom,
          viewX: e.clientX - scRect.left,
          viewY: e.clientY - scRect.top,
          padLeft: cRect.left - scRect.left + sc.scrollLeft,
          padTop: cRect.top - scRect.top + sc.scrollTop,
          moved: false,
          altOrShift: e.altKey || e.shiftKey,
          isRightClick: e.button === 2,
        };
      }
      return;
    }

    if (activeTool === 'text') {
      if (textInputState) {
        if (textInputState.value.trim()) {
          commitTextOverlay();
        } else {
          onChangeTextInputState({ x: pt.x, y: pt.y, value: '' });
        }
      } else {
        onChangeTextInputState({ x: pt.x, y: pt.y, value: '' });
      }
      return;
    }

    if (activeTool === 'shape') {
      const threshold = 7 / Math.max(0.25, zoom);
      const targets = collectSnapTargets(canvasWidth, canvasHeight, layers, []);
      const snappedStart = snapPointToTargets(pt, targets, threshold, e.altKey);
      shapeStartRef.current = snappedStart.point;
      setSnapGuides(snappedStart.guides);
      setDraftShapeRect({
        x: snappedStart.point.x,
        y: snappedStart.point.y,
        width: 1,
        height: 1,
      });
      return;
    }

    // 7. Selection Tools (Strict layer lock enforcement)
    if (
      activeTool === 'rect' ||
      activeTool === 'freeform' ||
      activeTool === 'polygon' ||
      activeTool === 'wand'
    ) {
      if (!activeLayer || activeLayer.locked) {
        onShowLockedNotice(
          `Layer "${activeLayer?.name || 'Canvas'}" is locked — unlock it in Layers before selecting or editing pixels.`
        );
        return;
      }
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
      if (polygonPoints.length >= 3) {
        const first = polygonPoints[0];
        const dist = Math.hypot(pt.x - first.x, pt.y - first.y);
        if (dist <= 10 || e.detail === 2) {
          const res = polygonPointsToMask(polygonPoints, canvasWidth, canvasHeight);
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
      if (!activeLayer) return;
      const localPt = canvasPointToLayerPixel(pt, activeLayer);
      if (!localPt) {
        if (activeSelection && !e.shiftKey && !e.altKey) {
          onFinalizeSelectionBeforeWand();
        }
        return;
      }

      const isAdd = e.shiftKey && !e.altKey;
      const isSubtract = e.altKey && !e.shiftKey;

      // Normal click (or selection on another layer): replace prior selection with a new Magic Wand mask
      if (
        !activeSelection ||
        activeSelection.layerId !== activeLayer.id ||
        (!isAdd && !isSubtract)
      ) {
        if (activeSelection) {
          onFinalizeSelectionBeforeWand();
        }
        const lctx = activeLayer.canvas.getContext('2d')!;
        const imgData = lctx.getImageData(
          0,
          0,
          activeLayer.canvas.width,
          activeLayer.canvas.height
        );
        const res = magicWandMask(imgData, localPt.x, localPt.y, tolerance);
        if (res) {
          extractRectSelection(
            {
              x: activeLayer.x + res.x,
              y: activeLayer.y + res.y,
              width: res.width,
              height: res.height,
            },
            res.mask
          );
        }
        return;
      }

      // Add (Shift) or Subtract (Alt) mode against an active selection on the same layer
      const lw = activeLayer.canvas.width;
      const lh = activeLayer.canvas.height;
      const lctx = activeLayer.canvas.getContext('2d')!;

      const fullCanvas = document.createElement('canvas');
      fullCanvas.width = lw;
      fullCanvas.height = lh;
      const fctx = fullCanvas.getContext('2d')!;
      fctx.imageSmoothingEnabled = false;
      fctx.drawImage(activeLayer.canvas, 0, 0);

      const selPixelsCanvas = document.createElement('canvas');
      selPixelsCanvas.width = activeSelection.width;
      selPixelsCanvas.height = activeSelection.height;
      const selImg = new ImageData(
        new Uint8ClampedArray(activeSelection.imageData.data),
        activeSelection.width,
        activeSelection.height
      );
      if (activeSelection.mask) {
        for (let i = 0; i < activeSelection.mask.length; i++) {
          if (activeSelection.mask[i] === 0) selImg.data[i * 4 + 3] = 0;
        }
      }
      selPixelsCanvas.getContext('2d')!.putImageData(selImg, 0, 0);

      fctx.save();
      fctx.translate(
        activeSelection.x - activeLayer.x + activeSelection.displayWidth / 2,
        activeSelection.y - activeLayer.y + activeSelection.displayHeight / 2
      );
      fctx.rotate((activeSelection.rotationDeg * Math.PI) / 180);
      fctx.drawImage(
        selPixelsCanvas,
        -activeSelection.displayWidth / 2,
        -activeSelection.displayHeight / 2,
        activeSelection.displayWidth,
        activeSelection.displayHeight
      );
      fctx.restore();

      const fullImgData = fctx.getImageData(0, 0, lw, lh);
      const wandRes = magicWandMask(fullImgData, localPt.x, localPt.y, tolerance);
      if (!wandRes) return;

      const prevMaskCanvas = document.createElement('canvas');
      prevMaskCanvas.width = lw;
      prevMaskCanvas.height = lh;
      const pmctx = prevMaskCanvas.getContext('2d')!;
      pmctx.imageSmoothingEnabled = false;

      const selMaskCanvas = document.createElement('canvas');
      selMaskCanvas.width = activeSelection.width;
      selMaskCanvas.height = activeSelection.height;
      const selMaskImg = new ImageData(activeSelection.width, activeSelection.height);
      for (let i = 0; i < activeSelection.width * activeSelection.height; i++) {
        const inside = !activeSelection.mask || activeSelection.mask[i] === 1;
        selMaskImg.data[i * 4 + 3] = inside ? 255 : 0;
      }
      selMaskCanvas.getContext('2d')!.putImageData(selMaskImg, 0, 0);

      pmctx.save();
      pmctx.translate(
        activeSelection.x - activeLayer.x + activeSelection.displayWidth / 2,
        activeSelection.y - activeLayer.y + activeSelection.displayHeight / 2
      );
      pmctx.rotate((activeSelection.rotationDeg * Math.PI) / 180);
      pmctx.drawImage(
        selMaskCanvas,
        -activeSelection.displayWidth / 2,
        -activeSelection.displayHeight / 2,
        activeSelection.displayWidth,
        activeSelection.displayHeight
      );
      pmctx.restore();

      const prevMaskData = pmctx.getImageData(0, 0, lw, lh).data;
      const combinedMask = new Uint8Array(lw * lh);
      let minX = lw;
      let minY = lh;
      let maxX = -1;
      let maxY = -1;

      for (let y = 0; y < lh; y++) {
        for (let x = 0; x < lw; x++) {
          const idx = y * lw + x;
          const inPrev = prevMaskData[idx * 4 + 3] >= 128;
          const inWand =
            x >= wandRes.x &&
            x < wandRes.x + wandRes.width &&
            y >= wandRes.y &&
            y < wandRes.y + wandRes.height &&
            wandRes.mask[(y - wandRes.y) * wandRes.width + (x - wandRes.x)] === 1;

          const keep = isAdd ? inPrev || inWand : inPrev && !inWand;
          if (keep) {
            combinedMask[idx] = 1;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (maxX < minX || maxY < minY) {
        if (activeSelection.modified) {
          onCommitSelection();
        } else {
          onCancelSelection();
        }
        return;
      }

      lctx.putImageData(fullImgData, 0, 0);
      const cw = maxX - minX + 1;
      const ch = maxY - minY + 1;
      const croppedMask = new Uint8Array(cw * ch);
      for (let y = 0; y < ch; y++) {
        for (let x = 0; x < cw; x++) {
          croppedMask[y * cw + x] = combinedMask[(minY + y) * lw + (minX + x)];
        }
      }

      extractRectSelection(
        {
          x: activeLayer.x + minX,
          y: activeLayer.y + minY,
          width: cw,
          height: ch,
        },
        croppedMask,
        Boolean(activeSelection.modified)
      );
    }
  };

  // Global mousemove & mouseup handlers
  useEffect(() => {
    const onWinMouseMove = (e: MouseEvent) => {
      // 0a. Magnifier scrub zoom (drag up = zoom in, drag down = zoom out) anchored to cursor
      if (magnifierDragRef.current) {
        const m = magnifierDragRef.current;
        if (
          !m.moved &&
          Math.hypot(e.clientX - m.startClientX, e.clientY - m.startClientY) >= 4
        ) {
          m.moved = true;
        }
        if (m.moved) {
          const deltaY = m.startClientY - e.clientY;
          const nextZoom = Math.max(
            0.25,
            Math.min(8, +(m.startZoom * Math.exp(deltaY * 0.008)).toFixed(3))
          );
          if (Math.abs(nextZoom - zoom) >= 0.001) {
            pendingZoomAnchorRef.current = {
              anchorCanvasX: m.anchorCanvasX,
              anchorCanvasY: m.anchorCanvasY,
              viewX: m.viewX,
              viewY: m.viewY,
              padLeft: m.padLeft,
              padTop: m.padTop,
            };
            onSetZoom(nextZoom);
          }
        }
        return;
      }

      // 0. Pan / Hand viewport drag
      if (panDragRef.current && scrollContainerRef.current) {
        const p = panDragRef.current;
        scrollContainerRef.current.scrollLeft =
          p.startScrollLeft - (e.clientX - p.startClientX);
        scrollContainerRef.current.scrollTop =
          p.startScrollTop - (e.clientY - p.startClientY);
        return;
      }

      const el = displayCanvasRef.current;
      if (!el) return;
      const rawPt = eventToCanvasPoint(e, false);
      const pt = eventToCanvasPoint(e, true);
      const snapThreshold = 7 / Math.max(0.25, zoom);
      const snapDisabled = e.altKey;

      // 0b. Live Text Box Drag Repositioning with Edge Snapping
      if (textDragRef.current && textInputState) {
        const td = textDragRef.current;
        const dx = rawPt.x - td.startPt.x;
        const dy = rawPt.y - td.startPt.y;
        const targets = collectSnapTargets(
          canvasWidth,
          canvasHeight,
          layers,
          textInputState.editingLayerId ? [textInputState.editingLayerId] : []
        );
        const { rect, guides } = snapMoveRect(
          {
            x: Math.round(td.origX + dx),
            y: Math.round(td.origY + dy),
            width: td.width,
            height: td.height,
          },
          targets,
          snapThreshold,
          snapDisabled
        );
        setSnapGuides(guides);
        onChangeTextInputState({
          ...textInputState,
          x: rect.x,
          y: rect.y,
        });
        return;
      }

      // 1. Rotating
      if (rotatingRef.current) {
        const r = rotatingRef.current;
        const currPointerAngle =
          (Math.atan2(rawPt.y - r.centerY, rawPt.x - r.centerX) * 180) / Math.PI;
        const delta = currPointerAngle - r.startPointerAngle;
        const snapped = snapRotationDeg(r.origRotation + delta, e.shiftKey);
        setLiveAngleReadout({ deg: snapped, fine: e.shiftKey });

        if (r.kind === 'selection' && activeSelection) {
          onSetSelection({ ...activeSelection, rotationDeg: snapped, modified: true });
        } else if (r.kind === 'layers' && r.origLayers) {
          const radDelta = ((snapped - r.origRotation) * Math.PI) / 180;
          const cos = Math.cos(radDelta);
          const sin = Math.sin(radDelta);
          const origMap = new Map(r.origLayers.map((o) => [o.id, o]));
          onUpdateTransformLayers(
            (layer) => {
              const orig = origMap.get(layer.id);
              if (!orig) return layer;
              const rx = orig.cx - r.centerX;
              const ry = orig.cy - r.centerY;
              const ncx = r.centerX + rx * cos - ry * sin;
              const ncy = r.centerY + rx * sin + ry * cos;
              return {
                ...layer,
                x: Math.round(ncx - orig.width / 2),
                y: Math.round(ncy - orig.height / 2),
                rotationDeg: snapRotationDeg(
                  orig.rotationDeg + (snapped - r.origRotation),
                  e.shiftKey
                ),
              };
            },
            r.origLayers.map((o) => o.id)
          );
        }
        return;
      }

      // 2. Resizing via 8 handles (with edge snapping for layer boxes)
      if (resizeHandleRef.current) {
        const rh = resizeHandleRef.current;
        const dxScreen = (e.clientX - rh.startClientX) / zoom;
        const dyScreen = (e.clientY - rh.startClientY) / zoom;
        const rad = (-rh.rotationDeg * Math.PI) / 180;
        const dx = dxScreen * Math.cos(rad) - dyScreen * Math.sin(rad);
        const dy = dxScreen * Math.sin(rad) + dyScreen * Math.cos(rad);

        let nx = rh.origBox.x;
        let ny = rh.origBox.y;
        let nw = rh.origBox.width;
        let nh = rh.origBox.height;

        if (rh.dir.includes('e')) nw = Math.max(4, rh.origBox.width + dx);
        if (rh.dir.includes('s')) nh = Math.max(4, rh.origBox.height + dy);
        if (rh.dir.includes('w')) {
          const maxShift = rh.origBox.width - 4;
          const shift = Math.min(maxShift, dx);
          nx = rh.origBox.x + shift;
          nw = rh.origBox.width - shift;
        }
        if (rh.dir.includes('n')) {
          const maxShift = rh.origBox.height - 4;
          const shift = Math.min(maxShift, dy);
          ny = rh.origBox.y + shift;
          nh = rh.origBox.height - shift;
        }

        if (e.shiftKey) {
          const aspect = rh.origBox.width / Math.max(1, rh.origBox.height);
          if (rh.dir === 'e' || rh.dir === 'w') {
            nh = Math.max(4, nw / aspect);
          } else if (rh.dir === 'n' || rh.dir === 's') {
            nw = Math.max(4, nh * aspect);
          } else {
            const scale = Math.max(nw / rh.origBox.width, nh / rh.origBox.height);
            nw = Math.max(4, rh.origBox.width * scale);
            nh = Math.max(4, rh.origBox.height * scale);
            if (rh.dir.includes('w')) nx = rh.origBox.x + rh.origBox.width - nw;
            if (rh.dir.includes('n')) ny = rh.origBox.y + rh.origBox.height - nh;
          }
        }

        let finalRect: Rect = {
          x: Math.round(nx),
          y: Math.round(ny),
          width: Math.max(4, Math.round(nw)),
          height: Math.max(4, Math.round(nh)),
        };

        if (
          rh.kind === 'layers' &&
          rh.origLayers &&
          Math.abs(rh.rotationDeg % 360) < 0.01 &&
          !e.shiftKey
        ) {
          const targets = collectSnapTargets(
            canvasWidth,
            canvasHeight,
            layers,
            rh.origLayers.map((o) => o.id)
          );
          const snapped = snapResizeEdges(
            { x: nx, y: ny, width: nw, height: nh },
            rh.dir,
            targets,
            snapThreshold,
            snapDisabled
          );
          finalRect = snapped.rect;
          setSnapGuides(snapped.guides);
        } else {
          setSnapGuides({ x: [], y: [] });
        }

        const rnx = finalRect.x;
        const rny = finalRect.y;
        const rnw = finalRect.width;
        const rnh = finalRect.height;

        if (rh.kind === 'selection' && activeSelection) {
          onSetSelection({
            ...activeSelection,
            x: rnx,
            y: rny,
            displayWidth: rnw,
            displayHeight: rnh,
            modified: true,
          });
        } else if (rh.kind === 'layers' && rh.origLayers) {
          const sx = rnw / Math.max(1, rh.origBox.width);
          const sy = rnh / Math.max(1, rh.origBox.height);
          const origMap = new Map(rh.origLayers.map((o) => [o.id, o]));
          onUpdateTransformLayers(
            (layer) => {
              const orig = origMap.get(layer.id);
              if (!orig) return layer;
              return {
                ...layer,
                x: Math.round(rnx + (orig.x - rh.origBox.x) * sx),
                y: Math.round(rny + (orig.y - rh.origBox.y) * sy),
                width: Math.max(4, Math.round(orig.width * sx)),
                height: Math.max(4, Math.round(orig.height * sy)),
              };
            },
            rh.origLayers.map((o) => o.id)
          );
        }
        return;
      }

      // 3. Drag Move (preview, selection, or layers with edge snapping)
      if (dragMoveRef.current) {
        const dm = dragMoveRef.current;
        const dx = rawPt.x - dm.startPt.x;
        const dy = rawPt.y - dm.startPt.y;

        if (dm.kind === 'preview' && resolutionPreview) {
          onUpdateResolutionPreview({
            ...resolutionPreview,
            x: Math.max(0, Math.min(canvasWidth - resolutionPreview.width, dm.origX + dx)),
            y: Math.max(0, Math.min(canvasHeight - resolutionPreview.height, dm.origY + dy)),
          });
        } else if (dm.kind === 'selection' && activeSelection) {
          onSetSelection({
            ...activeSelection,
            x: dm.origX + dx,
            y: dm.origY + dy,
            modified: true,
          });
        } else if (dm.kind === 'layers' && dm.origLayers) {
          const targets = collectSnapTargets(
            canvasWidth,
            canvasHeight,
            layers,
            dm.origLayers.map((o) => o.id)
          );
          const { rect: snappedRect, guides } = snapMoveRect(
            {
              x: Math.round(dm.origX + dx),
              y: Math.round(dm.origY + dy),
              width: dm.origBoxW ?? 1,
              height: dm.origBoxH ?? 1,
            },
            targets,
            snapThreshold,
            snapDisabled
          );
          setSnapGuides(guides);
          const snappedDx = snappedRect.x - dm.origX;
          const snappedDy = snappedRect.y - dm.origY;
          const origMap = new Map(dm.origLayers.map((o) => [o.id, o]));
          onUpdateTransformLayers(
            (layer) => {
              const orig = origMap.get(layer.id);
              if (!orig) return layer;
              return { ...layer, x: orig.x + snappedDx, y: orig.y + snappedDy };
            },
            dm.origLayers.map((o) => o.id)
          );
        }
        return;
      }

      // 4. Freehand drawing
      if (isDrawing && lastPtRef.current && activeDrawLayerRef.current) {
        strokeOnLayer(
          activeDrawLayerRef.current,
          lastPtRef.current,
          pt,
          drawColorRef.current,
          penSize,
          isErasingRef.current
        );
        lastPtRef.current = pt;
        return;
      }

      // 5. Shape drag drafting (with edge & canvas boundary snapping)
      if (shapeStartRef.current) {
        const sx = shapeStartRef.current.x;
        const sy = shapeStartRef.current.y;
        const shapePt = {
          x: Math.max(0, Math.min(canvasWidth, rawPt.x)),
          y: Math.max(0, Math.min(canvasHeight, rawPt.y)),
        };
        const targets = collectSnapTargets(canvasWidth, canvasHeight, layers, []);
        let targetPt = shapePt;
        if (!e.shiftKey) {
          const snappedEnd = snapPointToTargets(
            shapePt,
            targets,
            snapThreshold,
            snapDisabled
          );
          targetPt = snappedEnd.point;
          setSnapGuides(snappedEnd.guides);
        } else {
          setSnapGuides({ x: [], y: [] });
        }
        let dx = targetPt.x - sx;
        let dy = targetPt.y - sy;
        if (e.shiftKey) {
          const side = Math.max(Math.abs(dx), Math.abs(dy));
          dx = dx >= 0 ? side : -side;
          dy = dy >= 0 ? side : -side;
        }
        const rx = Math.min(sx, sx + dx);
        const ry = Math.min(sy, sy + dy);
        setDraftShapeRect({
          x: rx,
          y: ry,
          width: Math.max(4, Math.abs(dx)),
          height: Math.max(4, Math.abs(dy)),
        });
        return;
      }

      // 6. Rect selection drafting
      if (draftStartRef.current) {
        const sx = draftStartRef.current.x;
        const sy = draftStartRef.current.y;
        setDraftRect({
          x: Math.min(sx, pt.x),
          y: Math.min(sy, pt.y),
          width: Math.max(1, Math.abs(pt.x - sx) + 1),
          height: Math.max(1, Math.abs(pt.y - sy) + 1),
        });
        return;
      }

      // 7. Lasso drafting
      if (lassoPoints.length > 0 && activeTool === 'freeform') {
        setLassoPoints((prev) => [...prev, pt]);
      }
    };

    const onWinMouseUp = (e: MouseEvent) => {
      if (magnifierDragRef.current) {
        const m = magnifierDragRef.current;
        magnifierDragRef.current = null;
        if (!m.moved) {
          const zoomOut =
            e.altKey || e.shiftKey || m.altOrShift || m.isRightClick || e.button === 2;
          const step = zoomOut ? -0.25 : 0.25;
          const nextZoom = Math.max(0.25, Math.min(8, +(m.startZoom + step).toFixed(2)));
          if (Math.abs(nextZoom - zoom) >= 0.001) {
            pendingZoomAnchorRef.current = {
              anchorCanvasX: m.anchorCanvasX,
              anchorCanvasY: m.anchorCanvasY,
              viewX: m.viewX,
              viewY: m.viewY,
              padLeft: m.padLeft,
              padTop: m.padTop,
            };
            onSetZoom(nextZoom);
          }
        }
        return;
      }
      if (panDragRef.current) {
        panDragRef.current = null;
        setIsPanning(false);
        return;
      }
      if (textDragRef.current) {
        textDragRef.current = null;
        setSnapGuides({ x: [], y: [] });
        return;
      }
      if (rotatingRef.current) {
        rotatingRef.current = null;
        setLiveAngleReadout(null);
        return;
      }
      if (resizeHandleRef.current) {
        resizeHandleRef.current = null;
        setSnapGuides({ x: [], y: [] });
        return;
      }
      if (dragMoveRef.current) {
        dragMoveRef.current = null;
        setSnapGuides({ x: [], y: [] });
        return;
      }
      if (isDrawing) {
        setIsDrawing(false);
        lastPtRef.current = null;
        activeDrawLayerRef.current = null;
        onLayerMutated(true);
        return;
      }
      if (shapeStartRef.current) {
        shapeStartRef.current = null;
        setSnapGuides({ x: [], y: [] });
        const box = draftShapeRect;
        setDraftShapeRect(null);
        if (box && box.width >= 6 && box.height >= 6) {
          onCreateShapeLayer(box);
        }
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

  // Polygon drafting Enter / Esc
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === 'Enter' &&
        activeTool === 'polygon' &&
        polygonPoints.length >= 3
      ) {
        e.preventDefault();
        const res = polygonPointsToMask(polygonPoints, canvasWidth, canvasHeight);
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
    activeTool === 'pan'
      ? isPanning
        ? 'cursor-grabbing'
        : 'cursor-grab'
      : activeTool === 'move'
      ? 'cursor-move'
      : activeTool === 'pencil' ||
        activeTool === 'brush' ||
        activeTool === 'eraser' ||
        activeTool === 'fill' ||
        activeTool === 'shape'
      ? 'cursor-crosshair'
      : activeTool === 'eyedropper'
      ? 'cursor-copy'
      : activeTool === 'magnifier'
      ? isZoomOutModifier
        ? 'cursor-zoom-out'
        : 'cursor-zoom-in'
      : activeTool === 'text'
      ? 'cursor-text'
      : 'cursor-crosshair';

  // Free hand Rotation handle safe placement (never clipped under top ribbon!)
  const rotationHandlePlacement = useMemo(() => {
    if (!activeTransformBox || !freeHandRotateActive) return null;
    const topScreenY = activeTransformBox.y * zoom;
    const bottomScreenY = (activeTransformBox.y + activeTransformBox.height) * zoom;
    const halfW = (activeTransformBox.width / 2) * zoom;
    const halfH = (activeTransformBox.height / 2) * zoom;

    if (topScreenY >= 46) {
      return { x1: 0, y1: -halfH, x2: 0, y2: -halfH - 28, cx: 0, cy: -halfH - 34 };
    }
    if (bottomScreenY + 46 <= canvasHeight * zoom + 80) {
      return { x1: 0, y1: halfH, x2: 0, y2: halfH + 28, cx: 0, cy: halfH + 34 };
    }
    return { x1: halfW, y1: 0, x2: halfW + 28, y2: 0, cx: halfW + 34, cy: 0 };
  }, [activeTransformBox, freeHandRotateActive, zoom, canvasHeight]);

  // 8 interactive handle local positions
  const handlePoints = useMemo(() => {
    if (!activeTransformBox) return [];
    const hw = (activeTransformBox.width * zoom) / 2;
    const hh = (activeTransformBox.height * zoom) / 2;
    return [
      { dir: 'nw' as HandleDir, x: -hw, y: -hh },
      { dir: 'n' as HandleDir, x: 0, y: -hh },
      { dir: 'ne' as HandleDir, x: hw, y: -hh },
      { dir: 'e' as HandleDir, x: hw, y: 0 },
      { dir: 'se' as HandleDir, x: hw, y: hh },
      { dir: 's' as HandleDir, x: 0, y: hh },
      { dir: 'sw' as HandleDir, x: -hw, y: hh },
      { dir: 'w' as HandleDir, x: -hw, y: 0 },
    ];
  }, [activeTransformBox, zoom]);

  const cornerRotateZones = useMemo(() => {
    if (!activeTransformBox) return [];
    const hw = (activeTransformBox.width * zoom) / 2;
    const hh = (activeTransformBox.height * zoom) / 2;
    return [
      { id: 'nw', x: -hw - 18, y: -hh - 18 },
      { id: 'ne', x: hw + 4, y: -hh - 18 },
      { id: 'se', x: hw + 4, y: hh + 4 },
      { id: 'sw', x: -hw - 18, y: hh + 4 },
    ];
  }, [activeTransformBox, zoom]);

  return (
    <div
      className="flex-1 relative min-h-0 flex flex-col bg-[#CFD6E5] dark:bg-[#12151A]"
      onDragEnter={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragOver(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!isDragOver) setIsDragOver(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.currentTarget === e.target) setIsDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragOver(false);
        if (e.dataTransfer?.files?.length) {
          onDropFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* DOCKED FIXED-OVERLAY BANNERS (NEVER SHIFT CANVAS POSITION!) */}
      <div className="pointer-events-none absolute top-2 right-3 z-30 flex flex-col items-end gap-1.5">
        {resolutionPreview && (
          <div className="pointer-events-auto inline-flex items-center gap-3 px-3 py-1.5 bg-[#1E2229]/95 text-white border border-[#3B82F6] shadow-lg text-[12px]">
            <span className="font-semibold text-amber-300 font-mono-tabular">
              Select by resolution ({resolutionPreview.width} × {resolutionPreview.height}px)
            </span>
            <span className="opacity-85 hidden md:inline">
              Drag / Arrow Keys · Enter commits · Esc cancels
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

        {activeTransformBox && !resolutionPreview && (
          <div className="pointer-events-auto inline-flex items-center gap-2.5 px-3 py-1.5 bg-[#1E2229]/95 text-white border border-[#FFB900] shadow-lg text-[12px]">
            <span className="font-semibold text-amber-300">
              {freeHandRotateActive
                ? 'Free hand Rotation'
                : activeSelection
                ? 'Selection Transform'
                : 'Layer Transform'}
              :
            </span>
            <span className="font-mono-tabular">
              {Math.round(activeTransformBox.width)} × {Math.round(activeTransformBox.height)}px ·{' '}
              {activeTransformBox.rotationDeg.toFixed(0)}°
            </span>
            <span className="opacity-75 hidden lg:inline text-[11px]">
              15° snap (Shift = 1° / aspect) · Enter apply · Esc cancel
            </span>
            <button
              type="button"
              onClick={() => {
                if (activeSelection) onCommitSelection();
                else onCommitLayerTransform();
                onExitFreeHandRotate();
              }}
              className="px-2 py-0.5 bg-[#1979CA] hover:bg-[#156BB5] text-white text-[11px] font-medium cursor-pointer"
            >
              Apply (Enter)
            </button>
            <button
              type="button"
              onClick={() => {
                if (activeSelection) onCancelSelection();
                else onCancelLayerTransform();
                onExitFreeHandRotate();
              }}
              className="px-2 py-0.5 bg-[#374151] hover:bg-[#4B5563] text-white text-[11px] cursor-pointer"
            >
              Cancel (Esc)
            </button>
          </div>
        )}

        {lockedNotice && (
          <div className="pointer-events-auto inline-flex items-center gap-2 px-3 py-1.5 bg-[#7C2D12]/95 text-amber-100 border border-amber-400 shadow-lg text-[12px]">
            <span>{lockedNotice}</span>
            <button
              type="button"
              onClick={() => {
                onUnlockActiveLayer();
                onClearLockedNotice();
              }}
              className="px-2 py-0.5 bg-amber-500 hover:bg-amber-400 text-black text-[11px] font-semibold cursor-pointer whitespace-nowrap"
            >
              {activeLayer?.locked ? `Unlock "${activeLayer.name}"` : 'Unlock Layer'}
            </button>
            <button
              type="button"
              onClick={onClearLockedNotice}
              className="px-1.5 py-0.5 bg-black/25 hover:bg-black/40 text-amber-100 text-[11px] cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* Drag-and-Drop Overlay Highlight */}
      {isDragOver && (
        <div className="pointer-events-none absolute inset-0 z-40 border-4 border-dashed border-[#1979CA] bg-[#1979CA]/15 flex items-center justify-center">
          <div className="px-5 py-3 bg-[#1E2229] text-white border border-[#60A5FA] shadow-xl text-[13px] font-semibold">
            Drop image file to insert as new editable layer
          </div>
        </div>
      )}

      {/* Strictly Anchored Scrollable Canvas Area (Top-Left Fixed Position) */}
      <div
        ref={scrollContainerRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          onScrollChange(el.scrollLeft, el.scrollTop);
        }}
        className="flex-1 overflow-auto p-4 relative"
      >
        <div
          className={`relative inline-block shadow-[2px_3px_10px_rgba(0,0,0,0.18)] dark:shadow-[2px_3px_14px_rgba(0,0,0,0.55)] border border-[#9DA3AE] dark:border-[#343B46] ${
            transparentCanvas ? 'checkerboard-bg' : 'bg-white'
          }`}
          style={{
            width: `${canvasWidth * zoom}px`,
            height: `${canvasHeight * zoom}px`,
          }}
        >
          <canvas
            ref={displayCanvasRef}
            onMouseDown={handleMouseDown}
            onDoubleClick={handleDoubleClick}
            onContextMenu={(e) => e.preventDefault()}
            onMouseMove={(e) => onCursorMove(eventToCanvasPoint(e))}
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
                  'linear-gradient(to right, rgba(100,116,139,0.24) 1px, transparent 1px), linear-gradient(to bottom, rgba(100,116,139,0.24) 1px, transparent 1px)',
              }}
            />
          )}

          {/* SVG Interactive Overlay: Contours, Handles, Outside-Corner Rotation, Shape Draft & Preview */}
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

            {/* Drafting shape bounding guide */}
            {draftShapeRect && (
              <rect
                x={draftShapeRect.x * zoom}
                y={draftShapeRect.y * zoom}
                width={draftShapeRect.width * zoom}
                height={draftShapeRect.height * zoom}
                fill="none"
                stroke="#1979CA"
                strokeWidth={1.2}
                strokeDasharray="4 3"
              />
            )}

            {/* Drafting freeform lasso */}
            {lassoPoints.length > 1 && (
              <polyline
                points={lassoPoints.map((p) => `${p.x * zoom},${p.y * zoom}`).join(' ')}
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
                  points={polygonPoints.map((p) => `${p.x * zoom},${p.y * zoom}`).join(' ')}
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

            {/* Active Selection or Movable Layer Transform Box + 8 Resize Handles + Outside-Corner Rotate */}
            {activeTransformBox && (
              <g
                transform={`translate(${
                  (activeTransformBox.x + activeTransformBox.width / 2) * zoom
                }, ${(activeTransformBox.y + activeTransformBox.height / 2) * zoom}) rotate(${
                  activeTransformBox.rotationDeg
                })`}
              >
                {/* True Contour Marching Ants when non-rectangular mask is present */}
                {activeSelection?.contourPath ? (
                  <>
                    <g
                      transform={`translate(${
                        (-activeTransformBox.width * zoom) / 2
                      }, ${(-activeTransformBox.height * zoom) / 2}) scale(${
                        (activeTransformBox.width / activeSelection.width) * zoom
                      }, ${(activeTransformBox.height / activeSelection.height) * zoom})`}
                    >
                      <path
                        d={activeSelection.contourPath}
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth={1.6 / zoom}
                        vectorEffect="non-scaling-stroke"
                      />
                      <path
                        d={activeSelection.contourPath}
                        fill="none"
                        stroke="#111827"
                        strokeWidth={1.6 / zoom}
                        strokeDasharray="4 4"
                        vectorEffect="non-scaling-stroke"
                        className="animate-march"
                      />
                    </g>
                    {/* Subtle outer transform bounding guide for handles */}
                    <rect
                      x={(-activeTransformBox.width / 2) * zoom}
                      y={(-activeTransformBox.height / 2) * zoom}
                      width={activeTransformBox.width * zoom}
                      height={activeTransformBox.height * zoom}
                      fill="none"
                      stroke="rgba(25, 121, 202, 0.55)"
                      strokeWidth={1}
                      strokeDasharray="3 3"
                    />
                  </>
                ) : (
                  <>
                    <rect
                      x={(-activeTransformBox.width / 2) * zoom}
                      y={(-activeTransformBox.height / 2) * zoom}
                      width={activeTransformBox.width * zoom}
                      height={activeTransformBox.height * zoom}
                      fill="none"
                      stroke="#ffffff"
                      strokeWidth={1.5}
                    />
                    <rect
                      x={(-activeTransformBox.width / 2) * zoom}
                      y={(-activeTransformBox.height / 2) * zoom}
                      width={activeTransformBox.width * zoom}
                      height={activeTransformBox.height * zoom}
                      fill="none"
                      stroke="#111827"
                      strokeWidth={1.5}
                      strokeDasharray="4 4"
                      className="animate-march"
                    />
                  </>
                )}

                {/* Outside-Corner Invisible Rotation Hit Zones */}
                {cornerRotateZones.map((zone) => (
                  <rect
                    key={`rot-${zone.id}`}
                    x={zone.x}
                    y={zone.y}
                    width={16}
                    height={16}
                    fill="transparent"
                    style={{ cursor: ROTATE_CURSOR }}
                    className="pointer-events-auto"
                    onMouseDown={(e) =>
                      startRotationInteraction(e, activeTransformBox.kind)
                    }
                  />
                ))}

                {/* 8 Interactive MS Paint Square Resize Handles */}
                {handlePoints.map((hp) => (
                  <rect
                    key={hp.dir}
                    x={hp.x - 4}
                    y={hp.y - 4}
                    width={8}
                    height={8}
                    fill="#FFFFFF"
                    stroke="#111827"
                    strokeWidth={1.2}
                    style={{ cursor: HANDLE_CURSORS[hp.dir] }}
                    className="pointer-events-auto"
                    onMouseDown={(e) =>
                      startResizeInteraction(e, hp.dir, activeTransformBox.kind)
                    }
                  />
                ))}

                {/* Optional Safe-Clamped Free Hand Rotation Lollipop Handle */}
                {rotationHandlePlacement && (
                  <>
                    <line
                      x1={rotationHandlePlacement.x1}
                      y1={rotationHandlePlacement.y1}
                      x2={rotationHandlePlacement.x2}
                      y2={rotationHandlePlacement.y2}
                      stroke="#1979CA"
                      strokeWidth={1.5}
                    />
                    <circle
                      cx={rotationHandlePlacement.cx}
                      cy={rotationHandlePlacement.cy}
                      r={8}
                      fill="#FFB900"
                      stroke="#1E1E1E"
                      strokeWidth={1.5}
                      style={{ cursor: ROTATE_CURSOR }}
                      className="pointer-events-auto"
                      onMouseDown={(e) =>
                        startRotationInteraction(e, activeTransformBox.kind)
                      }
                    />
                  </>
                )}

                {/* Live Angle Readout Badge While Rotating */}
                {liveAngleReadout && (
                  <g
                    transform={`translate(0, ${
                      (-activeTransformBox.height / 2) * zoom - 48
                    })`}
                  >
                    <rect
                      x={-34}
                      y={-12}
                      width={68}
                      height={22}
                      rx={3}
                      fill="#111827"
                      stroke="#FFB900"
                      strokeWidth={1}
                    />
                    <text
                      x={0}
                      y={3}
                      textAnchor="middle"
                      fill="#FBBF24"
                      fontSize={11}
                      fontWeight={700}
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {liveAngleReadout.deg}°{liveAngleReadout.fine ? ' fine' : ''}
                    </text>
                  </g>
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

            {/* Magnetic Edge & Canvas Boundary Snap Guides */}
            {snapGuides.x.map((gx, idx) => (
              <line
                key={`snap-x-${gx}-${idx}`}
                x1={gx * zoom}
                y1={-12}
                x2={gx * zoom}
                y2={canvasHeight * zoom + 12}
                stroke="#3B82F6"
                strokeWidth={1.25}
                strokeDasharray="4 3"
              />
            ))}
            {snapGuides.y.map((gy, idx) => (
              <line
                key={`snap-y-${gy}-${idx}`}
                x1={-12}
                y1={gy * zoom}
                x2={canvasWidth * zoom + 12}
                y2={gy * zoom}
                stroke="#3B82F6"
                strokeWidth={1.25}
                strokeDasharray="4 3"
              />
            ))}
          </svg>

          {/* Inline Text Tool Box (Stays active while changing Font/Style/Color in Text ribbon) */}
          {textInputState && (
            <div
              onMouseDown={(e) => e.stopPropagation()}
              onDoubleClick={(e) => e.stopPropagation()}
              style={{
                left: `${textInputState.x * zoom}px`,
                top: `${textInputState.y * zoom}px`,
              }}
              className="absolute z-20 flex flex-col items-start"
            >
              <div
                onMouseDown={(e) => {
                  e.stopPropagation();
                  if (e.button !== 0) return;
                  const pt = eventToCanvasPoint(e, false);
                  const boxW = textareaRef.current
                    ? Math.max(20, Math.round(textareaRef.current.offsetWidth / zoom))
                    : 180;
                  const boxH = textareaRef.current
                    ? Math.max(20, Math.round(textareaRef.current.offsetHeight / zoom))
                    : 46;
                  textDragRef.current = {
                    startPt: pt,
                    origX: textInputState.x,
                    origY: textInputState.y,
                    width: boxW,
                    height: boxH,
                  };
                }}
                title="Drag to move text box (hold Alt to disable snapping)"
                className="w-full px-1.5 py-0.5 bg-[#1979CA] text-white text-[10px] font-medium flex items-center justify-between gap-2 cursor-move select-none shadow-sm"
              >
                <span className="flex items-center gap-1">
                  <svg
                    viewBox="0 0 12 6"
                    className="w-3 h-1.5 fill-current opacity-90"
                    aria-hidden="true"
                  >
                    <circle cx="2" cy="1.5" r="0.9" />
                    <circle cx="6" cy="1.5" r="0.9" />
                    <circle cx="10" cy="1.5" r="0.9" />
                    <circle cx="2" cy="4.5" r="0.9" />
                    <circle cx="6" cy="4.5" r="0.9" />
                    <circle cx="10" cy="4.5" r="0.9" />
                  </svg>
                  Text Box
                </span>
                <span className="opacity-80 text-[9.5px]">Alt: free move</span>
              </div>
              <textarea
                ref={textareaRef}
                autoFocus
                value={textInputState.value}
                onChange={(e) =>
                  onChangeTextInputState({
                    ...textInputState,
                    value: e.target.value,
                  })
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    commitTextOverlay();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    cancelTextOverlay();
                  }
                }}
                placeholder="Type text..."
                style={{
                  color: resolveBaseHexColor(color1),
                  backgroundColor:
                    textStyle.backgroundMode === 'opaque'
                      ? resolveBaseHexColor(color2)
                      : 'rgba(255, 255, 255, 0.25)',
                  fontFamily: `"${textStyle.fontFamily}", sans-serif`,
                  fontSize: `${textStyle.fontSize * zoom}px`,
                  fontWeight: textStyle.bold ? 700 : 400,
                  fontStyle: textStyle.italic ? 'italic' : 'normal',
                  textDecoration:
                    [
                      textStyle.underline ? 'underline' : '',
                      textStyle.strikethrough ? 'line-through' : '',
                    ]
                      .filter(Boolean)
                      .join(' ') || 'none',
                }}
                className="min-w-[180px] min-h-[46px] p-1.5 border border-dashed border-[#1979CA] outline-none resize leading-tight shadow-sm"
              />
              <div className="flex items-center gap-1 mt-1 px-1.5 py-0.5 bg-[#1E2229]/90 text-white border border-[#3B82F6] text-[10.5px] shadow-md">
                <button
                  type="button"
                  onClick={commitTextOverlay}
                  className="px-1.5 py-0.5 bg-[#1979CA] hover:bg-[#156BB5] text-white font-medium cursor-pointer"
                >
                  Apply (Enter)
                </button>
                <button
                  type="button"
                  onClick={cancelTextOverlay}
                  className="px-1.5 py-0.5 bg-[#374151] hover:bg-[#4B5563] text-white cursor-pointer"
                >
                  Cancel (Esc)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
