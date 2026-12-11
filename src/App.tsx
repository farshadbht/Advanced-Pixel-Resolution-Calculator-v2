import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActiveModal,
  ActiveSelection,
  ActiveTool,
  CanvasUnit,
  ColorMode,
  ExportFormat,
  HistorySnapshot,
  Point,
  RecentPicture,
  ResizeFitMode,
  ResolutionPreviewState,
  RibbonTab,
  SelectionTool,
  ThemeMode,
} from './types/editor';
import {
  applyColorModeToImageData,
  encodeCanvasToFormat,
  resizeCanvasContent,
} from './utils/canvasAlgorithms';
import {
  exportImageWithBridge,
  getSavedTheme,
  isElectronEnv,
  loadRecentPictures,
  openImageWithBridge,
  pushBrowserRecentPicture,
  saveImageWithBridge,
  saveThemePreference,
} from './utils/desktopBridge';
import { SplashScreen } from './components/SplashScreen';
import { TopRibbon } from './components/TopRibbon';
import { FileMenuOverlay } from './components/FileMenuOverlay';
import { EmptyWorkspace } from './components/EmptyWorkspace';
import { CanvasWorkspace } from './components/CanvasWorkspace';
import { HorizontalRuler, VerticalRuler } from './components/Rulers';
import { ThumbnailWindow } from './components/ThumbnailWindow';
import { StatusBar } from './components/StatusBar';
import { CanvasPropertiesModal } from './components/modals/CanvasPropertiesModal';
import { ResolutionCalculatorModal } from './components/modals/ResolutionCalculatorModal';
import { CalculatorConflictModal } from './components/modals/CalculatorConflictModal';
import { ResizeModal } from './components/modals/ResizeModal';
import { SelectByResolutionModal } from './components/modals/SelectByResolutionModal';
import { RotateByDegreeModal } from './components/modals/RotateByDegreeModal';
import { EditColorsModal } from './components/modals/EditColorsModal';
import { ShortcutKeysModal } from './components/modals/ShortcutKeysModal';

export default function App() {
  // Splash & Theme
  const [showSplash, setShowSplash] = useState(true);
  const [theme, setTheme] = useState<ThemeMode>(() => getSavedTheme());

  // Navigation & View State
  const [activeTab, setActiveTab] = useState<RibbonTab>('home');
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [pendingCalcSize, setPendingCalcSize] = useState<{
    width: number;
    height: number;
  } | null>(null);

  // Canvas & Document State (starts empty after splash until New / Open / Create Canvas)
  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hasCanvas, setHasCanvas] = useState(false);
  const [canvasWidth, setCanvasWidth] = useState(355);
  const [canvasHeight, setCanvasHeight] = useState(600);
  const [unit, setUnit] = useState<CanvasUnit>('Pixels');
  const [colorMode, setColorMode] = useState<ColorMode>('Color');
  const [fileName, setFileName] = useState('Untitled.png');
  const [filePath, setFilePath] = useState<string | undefined>(undefined);
  const [isDirty, setIsDirty] = useState(false);
  const [revision, setRevision] = useState(0);

  // View Options
  const [zoom, setZoom] = useState(1);
  const [showRulers, setShowRulers] = useState(false);
  const [showGridlines, setShowGridlines] = useState(false);
  const [showStatusBar, setShowStatusBar] = useState(true);
  const [showThumbnail, setShowThumbnail] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [scrollOffset, setScrollOffset] = useState({ left: 0, top: 0 });
  const [cursorPos, setCursorPos] = useState<Point | null>(null);

  // Tools & Colors
  const [activeTool, setActiveTool] = useState<ActiveTool>('pencil');
  const [selectedShapeTool, setSelectedShapeTool] =
    useState<SelectionTool>('rect');
  const [penSize, setPenSize] = useState(3);
  const [tolerance, setTolerance] = useState(24);
  const [color1, setColor1] = useState('#000000');
  const [color2, setColor2] = useState('#FFFFFF');
  const [activeColorSlot, setActiveColorSlot] = useState<1 | 2>(1);
  const [transparentSelection, setTransparentSelection] = useState(false);

  // Selection, Clipboard, Rotation & Resolution Preview
  const [activeSelection, setActiveSelection] =
    useState<ActiveSelection | null>(null);
  const [clipboardBuffer, setClipboardBuffer] = useState<ImageData | null>(null);
  const [freeHandRotateActive, setFreeHandRotateActive] = useState(false);
  const [resolutionPreview, setResolutionPreview] =
    useState<ResolutionPreviewState | null>(null);

  // History & Recent Pictures
  const historyRef = useRef<HistorySnapshot[]>([]);
  const historyIndexRef = useRef<number>(-1);
  const [historyMeta, setHistoryMeta] = useState({ canUndo: false, canRedo: false });
  const [recentPictures, setRecentPictures] = useState<RecentPicture[]>([]);

  // Apply Tailwind .dark class on root <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveThemePreference(theme);
  }, [theme]);

  // Load recent pictures on mount
  useEffect(() => {
    loadRecentPictures().then(setRecentPictures);
  }, []);

  // Ensure offscreen baseCanvas element exists
  const ensureBaseCanvas = (w: number, h: number): HTMLCanvasElement => {
    if (!baseCanvasRef.current) {
      baseCanvasRef.current = document.createElement('canvas');
    }
    baseCanvasRef.current.width = w;
    baseCanvasRef.current.height = h;
    return baseCanvasRef.current;
  };

  const syncHistoryMeta = () => {
    setHistoryMeta({
      canUndo: historyIndexRef.current > 0,
      canRedo: historyIndexRef.current < historyRef.current.length - 1,
    });
  };

  const pushHistorySnapshot = useCallback(
    (modeOverride?: ColorMode) => {
      const base = baseCanvasRef.current;
      if (!base) return;
      const ctx = base.getContext('2d')!;
      const snap: HistorySnapshot = {
        width: base.width,
        height: base.height,
        imageData: ctx.getImageData(0, 0, base.width, base.height),
        colorMode: modeOverride ?? colorMode,
      };
      const truncated = historyRef.current.slice(0, historyIndexRef.current + 1);
      truncated.push(snap);
      if (truncated.length > 30) truncated.shift();
      historyRef.current = truncated;
      historyIndexRef.current = truncated.length - 1;
      syncHistoryMeta();
    },
    [colorMode]
  );

  const resetHistoryWithCurrentCanvas = useCallback(
    (modeOverride?: ColorMode) => {
      const base = baseCanvasRef.current;
      if (!base) return;
      const ctx = base.getContext('2d')!;
      historyRef.current = [
        {
          width: base.width,
          height: base.height,
          imageData: ctx.getImageData(0, 0, base.width, base.height),
          colorMode: modeOverride ?? colorMode,
        },
      ];
      historyIndexRef.current = 0;
      syncHistoryMeta();
    },
    [colorMode]
  );

  const createBlankCanvas = useCallback(
    (
      width: number,
      height: number,
      nextUnit: CanvasUnit = unit,
      nextColorMode: ColorMode = colorMode
    ) => {
      const canvas = ensureBaseCanvas(width, height);
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);

      setCanvasWidth(width);
      setCanvasHeight(height);
      setUnit(nextUnit);
      setColorMode(nextColorMode);
      setHasCanvas(true);
      setFileName('Untitled.png');
      setFilePath(undefined);
      setIsDirty(false);
      setActiveSelection(null);
      setResolutionPreview(null);
      setFreeHandRotateActive(false);
      setZoom(1);
      resetHistoryWithCurrentCanvas(nextColorMode);
      setRevision((r) => r + 1);
    },
    [unit, colorMode, resetHistoryWithCurrentCanvas]
  );

  const loadDataUrlOntoCanvas = useCallback(
    (dataUrl: string, loadedName: string, loadedPath?: string) => {
      const img = new Image();
      img.onload = () => {
        const w = Math.max(1, img.naturalWidth || img.width);
        const h = Math.max(1, img.naturalHeight || img.height);
        const canvas = ensureBaseCanvas(w, h);
        const ctx = canvas.getContext('2d')!;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        setCanvasWidth(w);
        setCanvasHeight(h);
        setColorMode('Color');
        setHasCanvas(true);
        setFileName(loadedName);
        setFilePath(loadedPath);
        setIsDirty(false);
        setActiveSelection(null);
        setResolutionPreview(null);
        setFreeHandRotateActive(false);
        setZoom(1);
        resetHistoryWithCurrentCanvas('Color');
        setRevision((r) => r + 1);
      };
      img.src = dataUrl;
    },
    [resetHistoryWithCurrentCanvas]
  );

  const commitActiveSelection = useCallback(() => {
    if (!activeSelection || !baseCanvasRef.current) return;
    const base = baseCanvasRef.current;
    const bctx = base.getContext('2d')!;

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
        if (activeSelection.mask[i] === 0) imgCopy.data[i * 4 + 3] = 0;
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

    bctx.save();
    const cx = activeSelection.x + activeSelection.width / 2;
    const cy = activeSelection.y + activeSelection.height / 2;
    bctx.translate(cx, cy);
    bctx.rotate((activeSelection.rotationDeg * Math.PI) / 180);
    bctx.drawImage(
      off,
      -activeSelection.width / 2,
      -activeSelection.height / 2
    );
    bctx.restore();

    setActiveSelection(null);
    setFreeHandRotateActive(false);
    setIsDirty(true);
    pushHistorySnapshot();
    setRevision((r) => r + 1);
  }, [activeSelection, transparentSelection, color2, pushHistorySnapshot]);

  const handleCanvasMutated = useCallback(
    (shouldPushHistory: boolean) => {
      if (colorMode === 'Black and white' && baseCanvasRef.current) {
        const ctx = baseCanvasRef.current.getContext('2d')!;
        const img = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
        ctx.putImageData(applyColorModeToImageData(img, 'Black and white'), 0, 0);
      }
      setIsDirty(true);
      if (shouldPushHistory) {
        pushHistorySnapshot();
      }
      setRevision((r) => r + 1);
    },
    [colorMode, canvasWidth, canvasHeight, pushHistorySnapshot]
  );

  // Undo & Redo
  const handleUndo = useCallback(() => {
    if (historyIndexRef.current <= 0 || !baseCanvasRef.current) return;
    historyIndexRef.current -= 1;
    const snap = historyRef.current[historyIndexRef.current];
    const base = ensureBaseCanvas(snap.width, snap.height);
    base.getContext('2d')!.putImageData(snap.imageData, 0, 0);
    setCanvasWidth(snap.width);
    setCanvasHeight(snap.height);
    setColorMode(snap.colorMode);
    setActiveSelection(null);
    setResolutionPreview(null);
    setFreeHandRotateActive(false);
    syncHistoryMeta();
    setRevision((r) => r + 1);
  }, []);

  const handleRedo = useCallback(() => {
    if (
      historyIndexRef.current >= historyRef.current.length - 1 ||
      !baseCanvasRef.current
    )
      return;
    historyIndexRef.current += 1;
    const snap = historyRef.current[historyIndexRef.current];
    const base = ensureBaseCanvas(snap.width, snap.height);
    base.getContext('2d')!.putImageData(snap.imageData, 0, 0);
    setCanvasWidth(snap.width);
    setCanvasHeight(snap.height);
    setColorMode(snap.colorMode);
    setActiveSelection(null);
    setResolutionPreview(null);
    setFreeHandRotateActive(false);
    syncHistoryMeta();
    setRevision((r) => r + 1);
  }, []);

  // File Actions
  const handleOpenFile = useCallback(async () => {
    const res = await openImageWithBridge();
    if (res.canceled || !res.dataUrl) return;
    if (res.recent) setRecentPictures(res.recent);
    loadDataUrlOntoCanvas(
      res.dataUrl,
      res.fileName || 'Opened Image.png',
      res.filePath
    );
  }, [loadDataUrlOntoCanvas]);

  const handleOpenRecent = useCallback(
    async (item: RecentPicture) => {
      if (isElectronEnv() && window.desktopBridge && item.filePath) {
        const res = await window.desktopBridge.readImagePath(item.filePath);
        if (res.found && res.dataUrl) {
          if (res.recent) setRecentPictures(res.recent);
          loadDataUrlOntoCanvas(
            res.dataUrl,
            res.fileName || item.fileName,
            res.filePath
          );
          return;
        }
      }
      if (item.dataUrl) {
        loadDataUrlOntoCanvas(item.dataUrl, item.fileName, item.filePath);
      } else {
        handleOpenFile();
      }
    },
    [loadDataUrlOntoCanvas, handleOpenFile]
  );

  const getCompositedCanvas = useCallback((): HTMLCanvasElement | null => {
    if (!baseCanvasRef.current) return null;
    if (!activeSelection) return baseCanvasRef.current;

    const tmp = document.createElement('canvas');
    tmp.width = canvasWidth;
    tmp.height = canvasHeight;
    const ctx = tmp.getContext('2d')!;
    ctx.drawImage(baseCanvasRef.current, 0, 0);

    const off = document.createElement('canvas');
    off.width = activeSelection.width;
    off.height = activeSelection.height;
    off.getContext('2d')!.putImageData(activeSelection.imageData, 0, 0);

    ctx.save();
    ctx.translate(
      activeSelection.x + activeSelection.width / 2,
      activeSelection.y + activeSelection.height / 2
    );
    ctx.rotate((activeSelection.rotationDeg * Math.PI) / 180);
    ctx.drawImage(
      off,
      -activeSelection.width / 2,
      -activeSelection.height / 2
    );
    ctx.restore();
    return tmp;
  }, [activeSelection, canvasWidth, canvasHeight]);

  const handleSave = useCallback(async () => {
    const comp = getCompositedCanvas();
    if (!comp) return;
    const ext = fileName.split('.').pop()?.toLowerCase();
    const format: ExportFormat =
      ext === 'jpg' || ext === 'jpeg'
        ? 'jpeg'
        : ext === 'webp'
        ? 'webp'
        : ext === 'bmp'
        ? 'bmp'
        : 'png';
    const dataUrl = encodeCanvasToFormat(comp, format);
    const res = await saveImageWithBridge({
      filePath,
      suggestedName: fileName,
      dataUrl,
      format,
    });
    if (!res.canceled) {
      if (res.fileName) setFileName(res.fileName);
      if (res.filePath) setFilePath(res.filePath);
      if (res.recent) setRecentPictures(res.recent);
      setIsDirty(false);
    }
  }, [getCompositedCanvas, fileName, filePath]);

  const handleExport = useCallback(
    async (format: ExportFormat) => {
      // Non-destructive export: never alters active filePath, fileName, or dirty state
      const comp = getCompositedCanvas();
      if (!comp) return;
      const dataUrl = encodeCanvasToFormat(comp, format);
      await exportImageWithBridge({
        suggestedName: fileName,
        dataUrl,
        format,
      });
    },
    [getCompositedCanvas, fileName]
  );

  // Selection & Clipboard Operations
  const handleSelectAll = useCallback(() => {
    if (!hasCanvas || !baseCanvasRef.current) return;
    if (activeSelection) commitActiveSelection();
    const base = baseCanvasRef.current;
    const ctx = base.getContext('2d')!;
    const imageData = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
    ctx.fillStyle = color2;
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    setActiveSelection({
      id: Date.now(),
      x: 0,
      y: 0,
      width: canvasWidth,
      height: canvasHeight,
      imageData,
      rotationDeg: 0,
      transparent: transparentSelection,
    });
    pushHistorySnapshot();
    setRevision((r) => r + 1);
  }, [
    hasCanvas,
    activeSelection,
    commitActiveSelection,
    canvasWidth,
    canvasHeight,
    color2,
    transparentSelection,
    pushHistorySnapshot,
  ]);

  const handleInvertSelection = useCallback(() => {
    if (!hasCanvas || !activeSelection || !baseCanvasRef.current) return;
    const base = baseCanvasRef.current;
    const ctx = base.getContext('2d')!;

    // Re-composite current selection back onto canvas first
    const combined = getCompositedCanvas();
    if (!combined) return;
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    ctx.drawImage(combined, 0, 0);

    // Build inverted mask over full canvas
    const invMask = new Uint8Array(canvasWidth * canvasHeight);
    invMask.fill(1);
    for (let sy = 0; sy < activeSelection.height; sy++) {
      const cy = activeSelection.y + sy;
      if (cy < 0 || cy >= canvasHeight) continue;
      for (let sx = 0; sx < activeSelection.width; sx++) {
        const cx = activeSelection.x + sx;
        if (cx < 0 || cx >= canvasWidth) continue;
        const inside = activeSelection.mask
          ? activeSelection.mask[sy * activeSelection.width + sx] === 1
          : true;
        if (inside) {
          invMask[cy * canvasWidth + cx] = 0;
        }
      }
    }

    const fullData = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
    const clearedBase = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
    const r2 = parseInt(color2.slice(1, 3), 16);
    const g2 = parseInt(color2.slice(3, 5), 16);
    const b2 = parseInt(color2.slice(5, 7), 16);

    for (let i = 0; i < invMask.length; i++) {
      if (invMask[i] === 1) {
        clearedBase.data[i * 4] = r2;
        clearedBase.data[i * 4 + 1] = g2;
        clearedBase.data[i * 4 + 2] = b2;
        clearedBase.data[i * 4 + 3] = 255;
      }
    }
    ctx.putImageData(clearedBase, 0, 0);

    setActiveSelection({
      id: Date.now(),
      x: 0,
      y: 0,
      width: canvasWidth,
      height: canvasHeight,
      imageData: fullData,
      mask: invMask,
      rotationDeg: 0,
      transparent: transparentSelection,
    });
    pushHistorySnapshot();
    setRevision((r) => r + 1);
  }, [
    hasCanvas,
    activeSelection,
    getCompositedCanvas,
    canvasWidth,
    canvasHeight,
    color2,
    transparentSelection,
    pushHistorySnapshot,
  ]);

  const handleDeleteSelection = useCallback(() => {
    if (!activeSelection) return;
    setActiveSelection(null);
    setFreeHandRotateActive(false);
    setIsDirty(true);
    pushHistorySnapshot();
    setRevision((r) => r + 1);
  }, [activeSelection, pushHistorySnapshot]);

  const handleCopy = useCallback(() => {
    if (!activeSelection) return;
    setClipboardBuffer(
      new ImageData(
        new Uint8ClampedArray(activeSelection.imageData.data),
        activeSelection.width,
        activeSelection.height
      )
    );
  }, [activeSelection]);

  const handleCut = useCallback(() => {
    if (!activeSelection) return;
    handleCopy();
    handleDeleteSelection();
  }, [activeSelection, handleCopy, handleDeleteSelection]);

  const handlePaste = useCallback(() => {
    if (!clipboardBuffer) return;
    if (!hasCanvas) {
      createBlankCanvas(clipboardBuffer.width, clipboardBuffer.height);
    } else if (activeSelection) {
      commitActiveSelection();
    }
    setActiveSelection({
      id: Date.now(),
      x: 0,
      y: 0,
      width: clipboardBuffer.width,
      height: clipboardBuffer.height,
      imageData: new ImageData(
        new Uint8ClampedArray(clipboardBuffer.data),
        clipboardBuffer.width,
        clipboardBuffer.height
      ),
      rotationDeg: 0,
      transparent: transparentSelection,
    });
    setRevision((r) => r + 1);
  }, [
    clipboardBuffer,
    hasCanvas,
    createBlankCanvas,
    activeSelection,
    commitActiveSelection,
    transparentSelection,
  ]);

  const handlePasteFromFile = useCallback(async () => {
    const res = await openImageWithBridge();
    if (res.canceled || !res.dataUrl) return;
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const tmp = document.createElement('canvas');
      tmp.width = w;
      tmp.height = h;
      tmp.getContext('2d')!.drawImage(img, 0, 0);
      const data = tmp.getContext('2d')!.getImageData(0, 0, w, h);

      if (!hasCanvas) {
        createBlankCanvas(w, h);
      } else if (activeSelection) {
        commitActiveSelection();
      }
      setActiveSelection({
        id: Date.now(),
        x: 0,
        y: 0,
        width: w,
        height: h,
        imageData: data,
        rotationDeg: 0,
        transparent: transparentSelection,
      });
      setRevision((r) => r + 1);
    };
    img.src = res.dataUrl;
  }, [
    hasCanvas,
    createBlankCanvas,
    activeSelection,
    commitActiveSelection,
    transparentSelection,
  ]);

  // Image Crop, Resize & Rotate
  const handleCrop = useCallback(() => {
    if (!activeSelection || !baseCanvasRef.current) return;
    const off = document.createElement('canvas');
    off.width = activeSelection.width;
    off.height = activeSelection.height;
    off.getContext('2d')!.putImageData(activeSelection.imageData, 0, 0);

    const base = ensureBaseCanvas(
      activeSelection.width,
      activeSelection.height
    );
    const ctx = base.getContext('2d')!;
    ctx.fillStyle = color2;
    ctx.fillRect(0, 0, base.width, base.height);
    ctx.save();
    ctx.translate(base.width / 2, base.height / 2);
    ctx.rotate((activeSelection.rotationDeg * Math.PI) / 180);
    ctx.drawImage(off, -base.width / 2, -base.height / 2);
    ctx.restore();

    setCanvasWidth(base.width);
    setCanvasHeight(base.height);
    setActiveSelection(null);
    setFreeHandRotateActive(false);
    setIsDirty(true);
    pushHistorySnapshot();
    setRevision((r) => r + 1);
  }, [activeSelection, color2, pushHistorySnapshot]);

  const applyCanvasResize = useCallback(
    (targetW: number, targetH: number, mode: ResizeFitMode = 'stretch') => {
      if (!baseCanvasRef.current) return;
      if (activeSelection) commitActiveSelection();
      const resized = resizeCanvasContent(
        baseCanvasRef.current,
        targetW,
        targetH,
        mode,
        color2
      );
      const base = ensureBaseCanvas(targetW, targetH);
      base.getContext('2d')!.drawImage(resized, 0, 0);
      setCanvasWidth(targetW);
      setCanvasHeight(targetH);
      setIsDirty(true);
      pushHistorySnapshot();
      setRevision((r) => r + 1);
    },
    [activeSelection, commitActiveSelection, color2, pushHistorySnapshot]
  );

  const rotateByExactAngle = useCallback(
    (deg: number) => {
      if (!baseCanvasRef.current) return;
      if (activeSelection) {
        setActiveSelection({
          ...activeSelection,
          rotationDeg: activeSelection.rotationDeg + deg,
        });
        setRevision((r) => r + 1);
        return;
      }

      const src = baseCanvasRef.current;
      const rad = (deg * Math.PI) / 180;
      const absCos = Math.abs(Math.cos(rad));
      const absSin = Math.abs(Math.sin(rad));
      const newW = Math.max(
        1,
        Math.round(src.width * absCos + src.height * absSin)
      );
      const newH = Math.max(
        1,
        Math.round(src.width * absSin + src.height * absCos)
      );

      const off = document.createElement('canvas');
      off.width = newW;
      off.height = newH;
      const octx = off.getContext('2d')!;
      octx.fillStyle = color2;
      octx.fillRect(0, 0, newW, newH);
      octx.translate(newW / 2, newH / 2);
      octx.rotate(rad);
      octx.drawImage(src, -src.width / 2, -src.height / 2);

      const base = ensureBaseCanvas(newW, newH);
      base.getContext('2d')!.drawImage(off, 0, 0);
      setCanvasWidth(newW);
      setCanvasHeight(newH);
      setIsDirty(true);
      pushHistorySnapshot();
      setRevision((r) => r + 1);
    },
    [activeSelection, color2, pushHistorySnapshot]
  );

  const flipCanvas = useCallback(
    (axis: 'horizontal' | 'vertical') => {
      if (!baseCanvasRef.current) return;
      if (activeSelection) {
        const off = document.createElement('canvas');
        off.width = activeSelection.width;
        off.height = activeSelection.height;
        const tmp = document.createElement('canvas');
        tmp.width = activeSelection.width;
        tmp.height = activeSelection.height;
        tmp.getContext('2d')!.putImageData(activeSelection.imageData, 0, 0);
        const octx = off.getContext('2d')!;
        octx.save();
        octx.translate(
          axis === 'horizontal' ? off.width : 0,
          axis === 'vertical' ? off.height : 0
        );
        octx.scale(axis === 'horizontal' ? -1 : 1, axis === 'vertical' ? -1 : 1);
        octx.drawImage(tmp, 0, 0);
        octx.restore();
        setActiveSelection({
          ...activeSelection,
          imageData: octx.getImageData(0, 0, off.width, off.height),
        });
        setRevision((r) => r + 1);
        return;
      }

      const src = baseCanvasRef.current;
      const off = document.createElement('canvas');
      off.width = src.width;
      off.height = src.height;
      const octx = off.getContext('2d')!;
      octx.translate(
        axis === 'horizontal' ? src.width : 0,
        axis === 'vertical' ? src.height : 0
      );
      octx.scale(axis === 'horizontal' ? -1 : 1, axis === 'vertical' ? -1 : 1);
      octx.drawImage(src, 0, 0);

      src.getContext('2d')!.clearRect(0, 0, src.width, src.height);
      src.getContext('2d')!.drawImage(off, 0, 0);
      setIsDirty(true);
      pushHistorySnapshot();
      setRevision((r) => r + 1);
    },
    [activeSelection, pushHistorySnapshot]
  );

  const handleEnableFreeHandRotate = useCallback(() => {
    if (!hasCanvas) return;
    if (!activeSelection) {
      // Lift entire canvas into a rotatable selection cleanly
      handleSelectAll();
    }
    setFreeHandRotateActive(true);
  }, [hasCanvas, activeSelection, handleSelectAll]);

  // Select by Resolution workflow
  const handleConfirmSelectByResolution = useCallback(
    (
      reqWidth: number,
      reqHeight: number,
      aspectRatioLabel: string,
      autoResizeOriginal: boolean
    ) => {
      setActiveModal(null);
      if (!hasCanvas || !baseCanvasRef.current) {
        createBlankCanvas(reqWidth, reqHeight);
        setResolutionPreview({
          x: 0,
          y: 0,
          width: reqWidth,
          height: reqHeight,
          aspectRatioLabel,
        });
        return;
      }

      if (activeSelection) commitActiveSelection();

      let nextW = canvasWidth;
      let nextH = canvasHeight;

      // Proportionally enlarge original image just enough if requested dimensions exceed it
      if (autoResizeOriginal && (reqWidth > canvasWidth || reqHeight > canvasHeight)) {
        const scale = Math.max(reqWidth / canvasWidth, reqHeight / canvasHeight);
        nextW = Math.max(reqWidth, Math.ceil(canvasWidth * scale));
        nextH = Math.max(reqHeight, Math.ceil(canvasHeight * scale));

        const enlarged = resizeCanvasContent(
          baseCanvasRef.current,
          nextW,
          nextH,
          'stretch',
          color2
        );
        const base = ensureBaseCanvas(nextW, nextH);
        base.getContext('2d')!.drawImage(enlarged, 0, 0);
        setCanvasWidth(nextW);
        setCanvasHeight(nextH);
        setIsDirty(true);
        pushHistorySnapshot();
        setRevision((r) => r + 1);
      }

      const clampedW = Math.min(reqWidth, nextW);
      const clampedH = Math.min(reqHeight, nextH);
      const startX = Math.max(0, Math.round((nextW - clampedW) / 2));
      const startY = Math.max(0, Math.round((nextH - clampedH) / 2));

      setResolutionPreview({
        x: startX,
        y: startY,
        width: clampedW,
        height: clampedH,
        aspectRatioLabel,
      });
    },
    [
      hasCanvas,
      createBlankCanvas,
      activeSelection,
      commitActiveSelection,
      canvasWidth,
      canvasHeight,
      color2,
      pushHistorySnapshot,
    ]
  );

  const handleCommitResolutionPreview = useCallback(() => {
    if (!resolutionPreview || !baseCanvasRef.current) return;
    const base = baseCanvasRef.current;
    const ctx = base.getContext('2d')!;
    const { x, y, width, height } = resolutionPreview;

    const imageData = ctx.getImageData(x, y, width, height);
    ctx.fillStyle = color2;
    ctx.fillRect(x, y, width, height);

    setActiveSelection({
      id: Date.now(),
      x,
      y,
      width,
      height,
      imageData,
      rotationDeg: 0,
      transparent: transparentSelection,
    });
    setResolutionPreview(null);
    setSelectedShapeTool('rect');
    setActiveTool('rect');
    pushHistorySnapshot();
    setRevision((r) => r + 1);
  }, [
    resolutionPreview,
    color2,
    transparentSelection,
    pushHistorySnapshot,
  ]);

  // Fullscreen toggle (Electron IPC or Browser Fullscreen API)
  const handleToggleFullscreen = useCallback(async () => {
    if (isElectronEnv() && window.desktopBridge) {
      const next = await window.desktopBridge.toggleFullscreen();
      setIsFullscreen(next);
      return;
    }
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setIsFullscreen(true);
      } else {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  }, []);

  // Global Keyboard Shortcuts & Select by Resolution Preview Keys
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if (activeModal) return;

      // Temporary Preview Mode controls take precedence when not typing
      if (resolutionPreview && !isTyping) {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleCommitResolutionPreview();
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          setResolutionPreview(null);
          return;
        }
        if (
          e.key === 'ArrowUp' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight'
        ) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          let dx = 0;
          let dy = 0;
          if (e.key === 'ArrowLeft') dx = -step;
          if (e.key === 'ArrowRight') dx = step;
          if (e.key === 'ArrowUp') dy = -step;
          if (e.key === 'ArrowDown') dy = step;

          setResolutionPreview((prev) =>
            prev
              ? {
                  ...prev,
                  x: Math.max(
                    0,
                    Math.min(canvasWidth - prev.width, prev.x + dx)
                  ),
                  y: Math.max(
                    0,
                    Math.min(canvasHeight - prev.height, prev.y + dy)
                  ),
                }
              : null
          );
          return;
        }
      }

      if (isTyping) return;

      // Active selection arrow key nudging & Delete
      if (activeSelection) {
        if (e.key === 'Delete') {
          e.preventDefault();
          handleDeleteSelection();
          return;
        }
        if (
          e.key === 'ArrowUp' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight'
        ) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 1;
          setActiveSelection((prev) =>
            prev
              ? {
                  ...prev,
                  x:
                    e.key === 'ArrowLeft'
                      ? prev.x - step
                      : e.key === 'ArrowRight'
                      ? prev.x + step
                      : prev.x,
                  y:
                    e.key === 'ArrowUp'
                      ? prev.y - step
                      : e.key === 'ArrowDown'
                      ? prev.y + step
                      : prev.y,
                }
              : null
          );
          return;
        }
      }

      if (e.key === 'F11') {
        e.preventDefault();
        handleToggleFullscreen();
        return;
      }

      if (e.ctrlKey || e.metaKey) {
        const key = e.key.toLowerCase();
        if (key === 'n') {
          e.preventDefault();
          createBlankCanvas(355, 600);
        } else if (key === 'o') {
          e.preventDefault();
          handleOpenFile();
        } else if (key === 's') {
          e.preventDefault();
          if (hasCanvas) handleSave();
        } else if (key === 'z') {
          e.preventDefault();
          handleUndo();
        } else if (key === 'y') {
          e.preventDefault();
          handleRedo();
        } else if (key === 'x') {
          e.preventDefault();
          handleCut();
        } else if (key === 'c') {
          e.preventDefault();
          handleCopy();
        } else if (key === 'v') {
          e.preventDefault();
          handlePaste();
        } else if (key === 'a') {
          e.preventDefault();
          handleSelectAll();
        } else if (key === 'e') {
          e.preventDefault();
          setActiveModal('canvasProperties');
        } else if (key === 'w') {
          e.preventDefault();
          if (hasCanvas) setActiveModal('resize');
        } else if (key === 'r') {
          e.preventDefault();
          setShowRulers((v) => !v);
        } else if (key === 'g') {
          e.preventDefault();
          setShowGridlines((v) => !v);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeModal,
    resolutionPreview,
    canvasWidth,
    canvasHeight,
    activeSelection,
    hasCanvas,
    handleCommitResolutionPreview,
    handleDeleteSelection,
    handleToggleFullscreen,
    createBlankCanvas,
    handleOpenFile,
    handleSave,
    handleUndo,
    handleRedo,
    handleCut,
    handleCopy,
    handlePaste,
    handleSelectAll,
  ]);

  // Helper for Canvas Properties modal Apply
  const handleApplyCanvasProperties = (
    newW: number,
    newH: number,
    nextUnit: CanvasUnit,
    nextColorMode: ColorMode
  ) => {
    setActiveModal(null);
    if (!hasCanvas) {
      createBlankCanvas(newW, newH, nextUnit, nextColorMode);
      return;
    }
    if (activeSelection) commitActiveSelection();
    const base = baseCanvasRef.current!;
    const out = document.createElement('canvas');
    out.width = newW;
    out.height = newH;
    const octx = out.getContext('2d')!;
    octx.fillStyle = color2;
    octx.fillRect(0, 0, newW, newH);
    octx.drawImage(base, 0, 0);

    if (nextColorMode === 'Black and white') {
      const img = octx.getImageData(0, 0, newW, newH);
      octx.putImageData(
        applyColorModeToImageData(img, 'Black and white'),
        0,
        0
      );
    }

    const target = ensureBaseCanvas(newW, newH);
    target.getContext('2d')!.drawImage(out, 0, 0);

    setCanvasWidth(newW);
    setCanvasHeight(newH);
    setUnit(nextUnit);
    setColorMode(nextColorMode);
    setIsDirty(true);
    pushHistorySnapshot(nextColorMode);
    setRevision((r) => r + 1);
  };

  // Resolution Calculator Create Canvas behavior
  const handleCalculatorCreateCanvas = (width: number, height: number) => {
    setActiveModal(null);
    if (!hasCanvas) {
      createBlankCanvas(width, height);
      if (!isElectronEnv()) {
        setRecentPictures(
          pushBrowserRecentPicture({
            fileName: `Canvas_${width}x${height}.png`,
            updatedAt: Date.now(),
          })
        );
      }
      return;
    }
    setPendingCalcSize({ width, height });
    setActiveModal('calculatorConflict');
  };

  const selectionBox = activeSelection
    ? {
        x: activeSelection.x,
        y: activeSelection.y,
        width: activeSelection.width,
        height: activeSelection.height,
      }
    : null;

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#CFD6E5] dark:bg-[#12151A] text-[#1E1E1E] dark:text-slate-100">
      {showSplash && (
        <SplashScreen
          theme={theme}
          onComplete={() => setShowSplash(false)}
        />
      )}

      <TopRibbon
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        fileMenuOpen={fileMenuOpen}
        onToggleFileMenu={() => setFileMenuOpen((v) => !v)}
        hasCanvas={hasCanvas}
        fileName={fileName}
        isDirty={isDirty}
        canUndo={historyMeta.canUndo}
        canRedo={historyMeta.canRedo}
        onUndo={handleUndo}
        onRedo={handleRedo}
        hasClipboard={Boolean(clipboardBuffer)}
        hasSelection={Boolean(activeSelection)}
        onPaste={handlePaste}
        onPasteFromFile={handlePasteFromFile}
        onCut={handleCut}
        onCopy={handleCopy}
        activeTool={activeTool}
        selectedShapeTool={selectedShapeTool}
        transparentSelection={transparentSelection}
        onSelectTool={(t) => {
          if (activeSelection && t !== activeTool) commitActiveSelection();
          setActiveTool(t);
        }}
        onSelectShape={(shape) => {
          if (activeSelection) commitActiveSelection();
          setSelectedShapeTool(shape);
          setActiveTool(shape);
        }}
        onSelectAll={handleSelectAll}
        onInvertSelection={handleInvertSelection}
        onDeleteSelection={handleDeleteSelection}
        onToggleTransparentSelection={() =>
          setTransparentSelection((v) => !v)
        }
        onOpenModal={(m) => setActiveModal(m)}
        onCrop={handleCrop}
        onFreeHandRotate={handleEnableFreeHandRotate}
        onRotateRight90={() => rotateByExactAngle(90)}
        onRotateLeft90={() => rotateByExactAngle(-90)}
        onRotate180={() => rotateByExactAngle(180)}
        onFlipVertical={() => flipCanvas('vertical')}
        onFlipHorizontal={() => flipCanvas('horizontal')}
        penSize={penSize}
        onPenSizeChange={setPenSize}
        tolerance={tolerance}
        onToleranceChange={setTolerance}
        color1={color1}
        color2={color2}
        activeColorSlot={activeColorSlot}
        onActiveColorSlotChange={setActiveColorSlot}
        onPickPaletteColor={(hex, forceSlot) => {
          const target = forceSlot ?? activeColorSlot;
          if (target === 1) setColor1(hex);
          else setColor2(hex);
        }}
        onZoomIn={() => setZoom((z) => Math.min(8, +(z + 0.25).toFixed(2)))}
        onZoomOut={() => setZoom((z) => Math.max(0.25, +(z - 0.25).toFixed(2)))}
        onZoomReset={() => setZoom(1)}
        showRulers={showRulers}
        onToggleRulers={() => setShowRulers((v) => !v)}
        showGridlines={showGridlines}
        onToggleGridlines={() => setShowGridlines((v) => !v)}
        showStatusBar={showStatusBar}
        onToggleStatusBar={() => setShowStatusBar((v) => !v)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        showThumbnail={showThumbnail}
        onToggleThumbnail={() => setShowThumbnail((v) => !v)}
      />

      {fileMenuOpen && (
        <FileMenuOverlay
          hasCanvas={hasCanvas}
          recentPictures={recentPictures}
          onClose={() => setFileMenuOpen(false)}
          onNew={() => createBlankCanvas(355, 600)}
          onOpen={handleOpenFile}
          onSave={handleSave}
          onExport={handleExport}
          onOpenCanvasProperties={() => setActiveModal('canvasProperties')}
          onOpenResolutionCalculator={() =>
            setActiveModal('resolutionCalculator')
          }
          onOpenShortcutKeys={() => setActiveModal('shortcutKeys')}
          onOpenRecent={handleOpenRecent}
        />
      )}

      {/* Main Workspace Area */}
      <div className="flex-1 flex flex-col min-h-0 relative">
        {!hasCanvas ? (
          <EmptyWorkspace
            recentPictures={recentPictures}
            onNewCanvas={() => createBlankCanvas(355, 600)}
            onOpenImage={handleOpenFile}
            onOpenCalculator={() => setActiveModal('resolutionCalculator')}
            onOpenProperties={() => setActiveModal('canvasProperties')}
            onOpenRecent={handleOpenRecent}
          />
        ) : (
          <div className="flex-1 flex flex-col min-h-0">
            {showRulers && (
              <div className="flex shrink-0">
                <div className="w-5 h-5 shrink-0 bg-[#F5F6F7] dark:bg-[#1E2229] border-r border-b border-[#C8CED8] dark:border-[#343B46]" />
                <div className="flex-1 min-w-0">
                  <HorizontalRuler
                    width={canvasWidth}
                    zoom={zoom}
                    unit={unit}
                    cursorPos={cursorPos}
                    scrollLeft={scrollOffset.left}
                  />
                </div>
              </div>
            )}

            <div className="flex-1 flex min-h-0">
              {showRulers && (
                <VerticalRuler
                  height={canvasHeight}
                  zoom={zoom}
                  unit={unit}
                  cursorPos={cursorPos}
                  scrollTop={scrollOffset.top}
                />
              )}

              <CanvasWorkspace
                baseCanvasRef={baseCanvasRef}
                canvasWidth={canvasWidth}
                canvasHeight={canvasHeight}
                revision={revision}
                zoom={zoom}
                showGridlines={showGridlines}
                activeTool={activeTool}
                penSize={penSize}
                tolerance={tolerance}
                color1={color1}
                color2={color2}
                activeColorSlot={activeColorSlot}
                transparentSelection={transparentSelection}
                activeSelection={activeSelection}
                freeHandRotateActive={freeHandRotateActive}
                resolutionPreview={resolutionPreview}
                onCursorMove={setCursorPos}
                onScrollChange={(left, top) => setScrollOffset({ left, top })}
                onCanvasMutated={handleCanvasMutated}
                onSetSelection={setActiveSelection}
                onCommitSelection={commitActiveSelection}
                onUpdateResolutionPreview={setResolutionPreview}
                onCommitResolutionPreview={handleCommitResolutionPreview}
                onPickColor={(hex, slot) => {
                  if (slot === 1) setColor1(hex);
                  else setColor2(hex);
                }}
                onZoomStep={(delta) =>
                  setZoom((z) =>
                    Math.max(0.25, Math.min(8, +(z + delta).toFixed(2)))
                  )
                }
                onExitFreeHandRotate={() => setFreeHandRotateActive(false)}
              />
            </div>
          </div>
        )}

        {showThumbnail && hasCanvas && (
          <ThumbnailWindow
            sourceCanvas={baseCanvasRef.current}
            revision={revision}
            width={canvasWidth}
            height={canvasHeight}
            onClose={() => setShowThumbnail(false)}
          />
        )}
      </div>

      {showStatusBar && (
        <StatusBar
          hasCanvas={hasCanvas}
          cursorPos={cursorPos}
          selectionBox={selectionBox}
          previewLabel={
            resolutionPreview
              ? `Preview: ${resolutionPreview.width} × ${resolutionPreview.height}px`
              : null
          }
          canvasWidth={canvasWidth}
          canvasHeight={canvasHeight}
          zoom={zoom}
          onZoomChange={setZoom}
          onZoomIn={() => setZoom((z) => Math.min(8, +(z + 0.25).toFixed(2)))}
          onZoomOut={() =>
            setZoom((z) => Math.max(0.25, +(z - 0.25).toFixed(2)))
          }
        />
      )}

      {/* Specialized Modals */}
      {activeModal === 'canvasProperties' && (
        <CanvasPropertiesModal
          initialWidth={hasCanvas ? canvasWidth : 1920}
          initialHeight={hasCanvas ? canvasHeight : 1080}
          initialUnit={unit}
          initialColorMode={colorMode}
          onApply={handleApplyCanvasProperties}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'resolutionCalculator' && (
        <ResolutionCalculatorModal
          onCreateCanvas={handleCalculatorCreateCanvas}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'calculatorConflict' && pendingCalcSize && (
        <CalculatorConflictModal
          targetWidth={pendingCalcSize.width}
          targetHeight={pendingCalcSize.height}
          currentWidth={canvasWidth}
          currentHeight={canvasHeight}
          onReplace={() => {
            createBlankCanvas(pendingCalcSize.width, pendingCalcSize.height);
            setPendingCalcSize(null);
            setActiveModal(null);
          }}
          onResize={(mode) => {
            applyCanvasResize(
              pendingCalcSize.width,
              pendingCalcSize.height,
              mode
            );
            setPendingCalcSize(null);
            setActiveModal(null);
          }}
          onCancel={() => {
            setPendingCalcSize(null);
            setActiveModal(null);
          }}
        />
      )}

      {activeModal === 'resize' && hasCanvas && (
        <ResizeModal
          currentWidth={canvasWidth}
          currentHeight={canvasHeight}
          onApply={(w, h) => {
            setActiveModal(null);
            applyCanvasResize(w, h, 'stretch');
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'selectByResolution' && (
        <SelectByResolutionModal
          onConfirm={handleConfirmSelectByResolution}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'rotateByDegree' && hasCanvas && (
        <RotateByDegreeModal
          onApply={(deg) => {
            setActiveModal(null);
            rotateByExactAngle(deg);
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'editColors' && (
        <EditColorsModal
          initialColor={activeColorSlot === 1 ? color1 : color2}
          activeSlot={activeColorSlot}
          onApply={(hex, slot) => {
            if (slot === 1) setColor1(hex);
            else setColor2(hex);
            setActiveModal(null);
          }}
          onClose={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'shortcutKeys' && (
        <ShortcutKeysModal onClose={() => setActiveModal(null)} />
      )}
    </div>
  );
}
