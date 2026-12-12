import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActiveModal,
  ActiveSelection,
  ActiveTool,
  BlendMode,
  BrushType,
  CanvasUnit,
  ColorMode,
  EditorLayer,
  ExportFormat,
  HistorySnapshot,
  ImagePlacementMode,
  LayerSnapshot,
  Point,
  RecentPicture,
  Rect,
  ResizeFitMode,
  ResolutionPreviewState,
  RibbonTab,
  SelectionTool,
  TextMeta,
  TextureStyle,
  ThemeMode,
} from './types/editor';
import { resolveBaseHexColor } from './constants/palette';
import {
  applyColorModeToImageData,
  encodeCanvasToFormat,
  hexToRgb,
  resampleSelectionData,
  resizeCanvasContent,
} from './utils/canvasAlgorithms';
import {
  bakeLayerToWorkingBuffer,
  compositeLayersToCanvas,
  parsePsdBufferToProject,
  renderTextMetaToCanvas,
  serializeProjectToPsdUint8Array,
  traceMaskContourSvgPath,
} from './utils/contourAndPsd';
import { renderShapeToCanvas } from './utils/shapesCatalog';
import {
  base64ToArrayBuffer,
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
import { CanvasWorkspace, TextInputState } from './components/CanvasWorkspace';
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
import {
  ImagePlacementModal,
  computePlacementBounds,
} from './components/modals/ImagePlacementModal';

const DEFAULT_WIDTH = 600;
const DEFAULT_HEIGHT = 800;

function cloneCanvasElement(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, src.width);
  c.height = Math.max(1, src.height);
  c.getContext('2d')!.drawImage(src, 0, 0);
  return c;
}

function layersToSnapshots(layers: EditorLayer[]): LayerSnapshot[] {
  return layers.map((l) => {
    const ctx = l.canvas.getContext('2d')!;
    return {
      id: l.id,
      name: l.name,
      kind: l.kind,
      x: l.x,
      y: l.y,
      width: l.width,
      height: l.height,
      rotationDeg: l.rotationDeg,
      opacity: l.opacity,
      blendMode: l.blendMode,
      visible: l.visible,
      locked: l.locked,
      checked: l.checked,
      imageData: ctx.getImageData(0, 0, l.canvas.width, l.canvas.height),
      textMeta: l.textMeta ? { ...l.textMeta } : undefined,
      shapeMeta: l.shapeMeta ? { ...l.shapeMeta } : undefined,
    };
  });
}

function snapshotsToLayers(snaps: LayerSnapshot[]): EditorLayer[] {
  return snaps.map((s) => {
    const c = document.createElement('canvas');
    c.width = s.imageData.width;
    c.height = s.imageData.height;
    c.getContext('2d')!.putImageData(
      new ImageData(
        new Uint8ClampedArray(s.imageData.data),
        s.imageData.width,
        s.imageData.height
      ),
      0,
      0
    );
    return {
      id: s.id,
      name: s.name,
      kind: s.kind,
      canvas: c,
      x: s.x,
      y: s.y,
      width: s.width,
      height: s.height,
      rotationDeg: s.rotationDeg,
      opacity: s.opacity,
      blendMode: s.blendMode,
      visible: s.visible,
      locked: s.locked,
      checked: s.checked,
      textMeta: s.textMeta ? { ...s.textMeta } : undefined,
      shapeMeta: s.shapeMeta ? { ...s.shapeMeta } : undefined,
    };
  });
}

export default function App() {
  // Standalone 3-second splash appears BEFORE workspace mounts (skipped in Electron when native splashWindow already ran)
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('electronSplash') !== '1';
  });
  const [theme, setTheme] = useState<ThemeMode>(() => getSavedTheme());

  // Navigation & Modal State
  const [activeTab, setActiveTab] = useState<RibbonTab>('home');
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [pendingCalcSize, setPendingCalcSize] = useState<{
    width: number;
    height: number;
    transparent: boolean;
  } | null>(null);

  // Document & Multi-Layer State
  const [hasCanvas, setHasCanvas] = useState(false);
  const [canvasWidth, setCanvasWidth] = useState(DEFAULT_WIDTH);
  const [canvasHeight, setCanvasHeight] = useState(DEFAULT_HEIGHT);
  const [unit, setUnit] = useState<CanvasUnit>('Pixels');
  const [colorMode, setColorMode] = useState<ColorMode>('Color');
  const [transparentCanvas, setTransparentCanvas] = useState<boolean>(true);
  const [layers, setLayers] = useState<EditorLayer[]>([]);
  const [activeLayerId, setActiveLayerId] = useState<string>('');
  const [copiedLayerSnapshot, setCopiedLayerSnapshot] = useState<LayerSnapshot | null>(null);
  const [fileName, setFileName] = useState('Untitled.psd');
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

  // Tools, Brushes, Shapes, Text & Colors (Pan/Hand active by default)
  const [activeTool, setActiveTool] = useState<ActiveTool>('pan');
  const [selectedShapeTool, setSelectedShapeTool] = useState<SelectionTool>('rect');
  const [activeBrush, setActiveBrush] = useState<BrushType>('standard');
  const [activeShapeId, setActiveShapeId] = useState<string>('rect');
  const [outlineStyle, setOutlineStyle] = useState<TextureStyle>('solid');
  const [fillStyle, setFillStyle] = useState<TextureStyle>('none');
  const [penSize, setPenSize] = useState(3);
  const [tolerance, setTolerance] = useState(24);
  const [color1, setColor1] = useState('#000000');
  const [color2, setColor2] = useState('#FFFFFF');
  const [activeColorSlot, setActiveColorSlot] = useState<1 | 2>(1);
  const [transparentSelection, setTransparentSelection] = useState(false);

  const [textStyle, setTextStyle] = useState<Omit<TextMeta, 'content' | 'color1' | 'color2'>>({
    fontFamily: 'Calibri',
    fontSize: 24,
    bold: false,
    italic: false,
    underline: false,
    strikethrough: false,
    backgroundMode: 'transparent',
  });
  const [textInputState, setTextInputState] = useState<TextInputState | null>(null);
  const [editingTextLayerId, setEditingTextLayerId] = useState<string | null>(null);
  const [lockedNotice, setLockedNotice] = useState<string | null>(null);
  const [lockedTargetLayerId, setLockedTargetLayerId] = useState<string | null>(null);
  const [pendingImagePlacement, setPendingImagePlacement] = useState<{
    fileName: string;
    dataUrl: string;
    nativeWidth: number;
    nativeHeight: number;
  } | null>(null);

  // Selection, Clipboard, Layer Transforms & Preview
  const [activeSelection, setActiveSelection] = useState<ActiveSelection | null>(null);
  const [clipboardBuffer, setClipboardBuffer] = useState<ImageData | null>(null);
  const [pendingLayerTransformIds, setPendingLayerTransformIds] = useState<string[]>([]);
  const transformBackupRef = useRef<{
    layers: LayerSnapshot[];
    isNewPlacement: boolean;
  } | null>(null);
  const selectionBackupRef = useRef<LayerSnapshot[] | null>(null);
  const [freeHandRotateActive, setFreeHandRotateActive] = useState(false);
  const [resolutionPreview, setResolutionPreview] =
    useState<ResolutionPreviewState | null>(null);

  // History & Recent Files
  const historyRef = useRef<HistorySnapshot[]>([]);
  const historyIndexRef = useRef<number>(-1);
  const [historyMeta, setHistoryMeta] = useState({ canUndo: false, canRedo: false });
  const [recentPictures, setRecentPictures] = useState<RecentPicture[]>([]);

  const activeLayer = useMemo(
    () => layers.find((l) => l.id === activeLayerId) || layers[layers.length - 1],
    [layers, activeLayerId]
  );

  const showTextTab =
    activeTool === 'text' ||
    Boolean(editingTextLayerId) ||
    (activeTab === 'text' && activeLayer?.kind === 'text');

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveThemePreference(theme);
  }, [theme]);

  useEffect(() => {
    loadRecentPictures().then(setRecentPictures);
  }, []);

  useEffect(() => {
    if (!lockedNotice) return;
    const t = window.setTimeout(() => {
      setLockedNotice(null);
      setLockedTargetLayerId(null);
    }, 3800);
    return () => window.clearTimeout(t);
  }, [lockedNotice]);

  const triggerLockedNotice = useCallback((msg: string, layerId?: string) => {
    setLockedNotice(msg);
    setLockedTargetLayerId(layerId ?? null);
  }, []);

  const syncHistoryMeta = () => {
    setHistoryMeta({
      canUndo: historyIndexRef.current > 0,
      canRedo: historyIndexRef.current < historyRef.current.length - 1,
    });
  };

  const pushHistorySnapshot = useCallback(
    (
      nextLayers: EditorLayer[],
      nextW: number,
      nextH: number,
      nextMode: ColorMode,
      nextTransparent: boolean,
      nextActiveId: string
    ) => {
      const snap: HistorySnapshot = {
        width: nextW,
        height: nextH,
        colorMode: nextMode,
        transparentCanvas: nextTransparent,
        activeLayerId: nextActiveId,
        layers: layersToSnapshots(nextLayers),
      };
      const truncated = historyRef.current.slice(0, historyIndexRef.current + 1);
      truncated.push(snap);
      if (truncated.length > 25) truncated.shift();
      historyRef.current = truncated;
      historyIndexRef.current = truncated.length - 1;
      syncHistoryMeta();
    },
    []
  );

  const resetHistory = useCallback(
    (
      nextLayers: EditorLayer[],
      nextW: number,
      nextH: number,
      nextMode: ColorMode,
      nextTransparent: boolean,
      nextActiveId: string
    ) => {
      historyRef.current = [
        {
          width: nextW,
          height: nextH,
          colorMode: nextMode,
          transparentCanvas: nextTransparent,
          activeLayerId: nextActiveId,
          layers: layersToSnapshots(nextLayers),
        },
      ];
      historyIndexRef.current = 0;
      syncHistoryMeta();
    },
    []
  );

  const createBlankCanvas = useCallback(
    (
      width = DEFAULT_WIDTH,
      height = DEFAULT_HEIGHT,
      nextUnit: CanvasUnit = unit,
      nextColorMode: ColorMode = colorMode,
      nextTransparent = true
    ) => {
      const base = document.createElement('canvas');
      base.width = width;
      base.height = height;
      const bctx = base.getContext('2d')!;
      if (!nextTransparent) {
        bctx.fillStyle = '#FFFFFF';
        bctx.fillRect(0, 0, width, height);
      }

      const baseLayer: EditorLayer = {
        id: `layer-${Date.now()}-canvas`,
        name: 'Canvas',
        kind: 'canvas',
        canvas: base,
        x: 0,
        y: 0,
        width,
        height,
        rotationDeg: 0,
        opacity: 1,
        blendMode: 'normal',
        visible: true,
        locked: true, // Bottom base layer locked by default
        checked: false,
      };

      const nextLayers = [baseLayer];
      setLayers(nextLayers);
      setActiveLayerId(baseLayer.id);
      setCanvasWidth(width);
      setCanvasHeight(height);
      setUnit(nextUnit);
      setColorMode(nextColorMode);
      setTransparentCanvas(nextTransparent);
      setHasCanvas(true);
      setFileName('Untitled.psd');
      setFilePath(undefined);
      setIsDirty(false);
      setActiveSelection(null);
      setPendingLayerTransformIds([]);
      setResolutionPreview(null);
      setFreeHandRotateActive(false);
      setTextInputState(null);
      setEditingTextLayerId(null);
      setActiveTool('pan');
      setActiveTab('home');
      setZoom(1);
      resetHistory(nextLayers, width, height, nextColorMode, nextTransparent, baseLayer.id);
      setRevision((r) => r + 1);
    },
    [unit, colorMode, resetHistory]
  );

  const loadProjectDocument = useCallback(
    (
      width: number,
      height: number,
      nextLayers: EditorLayer[],
      nextName: string,
      nextPath: string | undefined,
      nextMode: ColorMode,
      nextTransparent: boolean
    ) => {
      const topId = nextLayers[nextLayers.length - 1]?.id || '';
      setLayers(nextLayers);
      setActiveLayerId(topId);
      setCanvasWidth(width);
      setCanvasHeight(height);
      setColorMode(nextMode);
      setTransparentCanvas(nextTransparent);
      setHasCanvas(true);
      setFileName(nextName);
      setFilePath(nextPath);
      setIsDirty(false);
      setActiveSelection(null);
      setPendingLayerTransformIds([]);
      setResolutionPreview(null);
      setFreeHandRotateActive(false);
      setTextInputState(null);
      setEditingTextLayerId(null);
      setActiveTool('pan');
      setActiveTab('home');
      setZoom(1);
      resetHistory(nextLayers, width, height, nextMode, nextTransparent, topId);
      setRevision((r) => r + 1);
    },
    [resetHistory]
  );

  const loadImageAsProjectOrLayer = useCallback(
    (dataUrl: string, loadedName: string, loadedPath?: string) => {
      const img = new Image();
      img.onload = () => {
        const w = Math.max(1, img.naturalWidth || img.width);
        const h = Math.max(1, img.naturalHeight || img.height);

        const imgCanvas = document.createElement('canvas');
        imgCanvas.width = w;
        imgCanvas.height = h;
        imgCanvas.getContext('2d')!.drawImage(img, 0, 0, w, h);

        // Open as full project
        const baseLayer: EditorLayer = {
          id: `layer-${Date.now()}-canvas`,
          name: 'Canvas',
          kind: 'canvas',
          canvas: imgCanvas,
          x: 0,
          y: 0,
          width: w,
          height: h,
          rotationDeg: 0,
          opacity: 1,
          blendMode: 'normal',
          visible: true,
          locked: false,
          checked: false,
        };
        loadProjectDocument(w, h, [baseLayer], loadedName, loadedPath, 'Color', true);
      };
      img.src = dataUrl;
    },
    [loadProjectDocument]
  );

  // Open Load Image Placement Mode dialog (Original size / Fit / Fill / Stretch)
  const openImagePlacementPrompt = useCallback(
    (dataUrl: string, loadedName: string) => {
      const img = new Image();
      img.onload = () => {
        const w = Math.max(1, img.naturalWidth || img.width);
        const h = Math.max(1, img.naturalHeight || img.height);
        if (!hasCanvas) {
          createBlankCanvas(DEFAULT_WIDTH, DEFAULT_HEIGHT, unit, colorMode, true);
        }
        setPendingImagePlacement({
          fileName: loadedName,
          dataUrl,
          nativeWidth: w,
          nativeHeight: h,
        });
      };
      img.src = dataUrl;
    },
    [hasCanvas, createBlankCanvas, unit, colorMode]
  );

  const handleConfirmImagePlacement = useCallback(
    (mode: ImagePlacementMode) => {
      if (!pendingImagePlacement) return;
      const { dataUrl, fileName: imgName, nativeWidth, nativeHeight } = pendingImagePlacement;
      const bounds = computePlacementBounds(
        mode,
        nativeWidth,
        nativeHeight,
        canvasWidth,
        canvasHeight
      );
      const img = new Image();
      img.onload = () => {
        const imgCanvas = document.createElement('canvas');
        imgCanvas.width = bounds.width;
        imgCanvas.height = bounds.height;
        const ictx = imgCanvas.getContext('2d')!;
        ictx.imageSmoothingEnabled = false;
        ictx.drawImage(img, 0, 0, bounds.width, bounds.height);

        const newLayer: EditorLayer = {
          id: `layer-${Date.now()}-img`,
          name: imgName.replace(/\.[^.]+$/, '') || `Image ${layers.length}`,
          kind: 'image',
          canvas: imgCanvas,
          x: bounds.x,
          y: bounds.y,
          width: bounds.width,
          height: bounds.height,
          rotationDeg: 0,
          opacity: 1,
          blendMode: 'normal',
          visible: true,
          locked: false,
          checked: false,
        };

        transformBackupRef.current = {
          layers: layersToSnapshots(layers),
          isNewPlacement: true,
        };
        const idx = layers.findIndex((l) => l.id === activeLayerId);
        const insertAt = idx >= 0 ? idx + 1 : layers.length;
        const next = [...layers];
        next.splice(insertAt, 0, newLayer);
        setLayers(next);
        setActiveLayerId(newLayer.id);
        setPendingLayerTransformIds([newLayer.id]);
        setPendingImagePlacement(null);
        setIsDirty(true);
        setRevision((r) => r + 1);
      };
      img.src = dataUrl;
    },
    [pendingImagePlacement, canvasWidth, canvasHeight, layers, activeLayerId]
  );

  // Strict layer lock check: locked layers are strictly immutable
  const handleEnsureDrawableLayer = useCallback((): EditorLayer | null => {
    if (!activeLayer) return null;
    if (!activeLayer.locked) return activeLayer;
    triggerLockedNotice(
      `Layer "${activeLayer.name}" is locked — unlock it in Layers or add a new layer to edit.`,
      activeLayer.id
    );
    return null;
  }, [activeLayer, triggerLockedNotice]);

  // Capture pre-selection snapshot BEFORE pixels are lifted/cleared from a layer
  const handleBeginSelectionBackup = useCallback(() => {
    if (!selectionBackupRef.current) {
      selectionBackupRef.current = layersToSnapshots(layers);
    }
  }, [layers]);

  // Save pre-selection snapshot if none has been captured yet
  const handleSetSelection = useCallback(
    (sel: ActiveSelection | null) => {
      if (sel && !selectionBackupRef.current) {
        selectionBackupRef.current = layersToSnapshots(layers);
      }
      setActiveSelection(sel);
    },
    [layers]
  );

  const commitActiveSelection = useCallback(() => {
    if (!activeSelection) return;
    const target = layers.find((l) => l.id === activeSelection.layerId) || activeLayer;
    if (!target) {
      setActiveSelection(null);
      return;
    }
    if (target.locked) {
      triggerLockedNotice(
        `Layer "${target.name}" is locked — unlock it in Layers before applying changes.`,
        target.id
      );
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
        if (activeSelection.mask[i] === 0) imgCopy.data[i * 4 + 3] = 0;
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

    const lctx = target.canvas.getContext('2d')!;
    lctx.save();
    const cx = activeSelection.x - target.x + activeSelection.displayWidth / 2;
    const cy = activeSelection.y - target.y + activeSelection.displayHeight / 2;
    lctx.translate(cx, cy);
    lctx.rotate((activeSelection.rotationDeg * Math.PI) / 180);
    lctx.drawImage(
      off,
      -activeSelection.displayWidth / 2,
      -activeSelection.displayHeight / 2,
      activeSelection.displayWidth,
      activeSelection.displayHeight
    );
    lctx.restore();

    selectionBackupRef.current = null;
    setActiveSelection(null);
    setFreeHandRotateActive(false);
    setIsDirty(true);
    pushHistorySnapshot(
      layers,
      canvasWidth,
      canvasHeight,
      colorMode,
      transparentCanvas,
      activeLayerId
    );
    setRevision((r) => r + 1);
  }, [
    activeSelection,
    layers,
    activeLayer,
    transparentSelection,
    color2,
    pushHistorySnapshot,
    canvasWidth,
    canvasHeight,
    colorMode,
    transparentCanvas,
    activeLayerId,
  ]);

  const cancelActiveSelection = useCallback(() => {
    if (!activeSelection) return;
    if (selectionBackupRef.current) {
      const restored = snapshotsToLayers(selectionBackupRef.current);
      setLayers(restored);
      selectionBackupRef.current = null;
    }
    setActiveSelection(null);
    setFreeHandRotateActive(false);
    setRevision((r) => r + 1);
  }, [activeSelection]);

  const finalizeSelectionBeforeWand = useCallback(() => {
    if (!activeSelection) return;
    if (activeSelection.modified) {
      commitActiveSelection();
      return;
    }
    const target = layers.find((l) => l.id === activeSelection.layerId) || activeLayer;
    if (target) {
      const snap = selectionBackupRef.current?.find((s) => s.id === target.id);
      if (
        snap &&
        snap.imageData.width === target.canvas.width &&
        snap.imageData.height === target.canvas.height
      ) {
        target.canvas.getContext('2d')!.putImageData(
          new ImageData(
            new Uint8ClampedArray(snap.imageData.data),
            snap.imageData.width,
            snap.imageData.height
          ),
          0,
          0
        );
      } else {
        const off = document.createElement('canvas');
        off.width = activeSelection.width;
        off.height = activeSelection.height;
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
        off.getContext('2d')!.putImageData(imgCopy, 0, 0);
        const lctx = target.canvas.getContext('2d')!;
        lctx.drawImage(
          off,
          activeSelection.x - target.x,
          activeSelection.y - target.y,
          activeSelection.displayWidth,
          activeSelection.displayHeight
        );
      }
    }
    selectionBackupRef.current = null;
    setActiveSelection(null);
    setFreeHandRotateActive(false);
    setRevision((r) => r + 1);
  }, [activeSelection, commitActiveSelection, layers, activeLayer]);

  const commitLayerTransform = useCallback(() => {
    if (pendingLayerTransformIds.length === 0) return;
    const idSet = new Set(pendingLayerTransformIds);
    const nextLayers = layers.map((l) =>
      idSet.has(l.id) && !l.locked ? bakeLayerToWorkingBuffer(l) : l
    );
    transformBackupRef.current = null;
    setLayers(nextLayers);
    setPendingLayerTransformIds([]);
    setFreeHandRotateActive(false);
    setIsDirty(true);
    pushHistorySnapshot(
      nextLayers,
      canvasWidth,
      canvasHeight,
      colorMode,
      transparentCanvas,
      activeLayerId
    );
    setRevision((r) => r + 1);
  }, [
    pendingLayerTransformIds,
    layers,
    canvasWidth,
    canvasHeight,
    colorMode,
    transparentCanvas,
    activeLayerId,
    pushHistorySnapshot,
  ]);

  const cancelLayerTransform = useCallback(() => {
    if (pendingLayerTransformIds.length === 0) return;
    if (transformBackupRef.current) {
      const restored = snapshotsToLayers(transformBackupRef.current.layers);
      setLayers(restored);
      setActiveLayerId(restored[restored.length - 1]?.id || '');
      transformBackupRef.current = null;
    }
    setPendingLayerTransformIds([]);
    setFreeHandRotateActive(false);
    setRevision((r) => r + 1);
  }, [pendingLayerTransformIds]);

  const handleLayerMutated = useCallback(
    (shouldPushHistory: boolean) => {
      if (colorMode === 'Black and white') {
        for (const layer of layers) {
          if (!layer.locked) {
            const ctx = layer.canvas.getContext('2d')!;
            const img = ctx.getImageData(0, 0, layer.canvas.width, layer.canvas.height);
            ctx.putImageData(applyColorModeToImageData(img, 'Black and white'), 0, 0);
          }
        }
      }
      setIsDirty(true);
      if (shouldPushHistory) {
        pushHistorySnapshot(
          layers,
          canvasWidth,
          canvasHeight,
          colorMode,
          transparentCanvas,
          activeLayerId
        );
      }
      setRevision((r) => r + 1);
    },
    [
      colorMode,
      layers,
      canvasWidth,
      canvasHeight,
      transparentCanvas,
      activeLayerId,
      pushHistorySnapshot,
    ]
  );

  // Undo & Redo
  const handleUndo = useCallback(() => {
    if (historyIndexRef.current <= 0) return;
    historyIndexRef.current -= 1;
    const snap = historyRef.current[historyIndexRef.current];
    const restored = snapshotsToLayers(snap.layers);
    setLayers(restored);
    setActiveLayerId(snap.activeLayerId);
    setCanvasWidth(snap.width);
    setCanvasHeight(snap.height);
    setColorMode(snap.colorMode);
    setTransparentCanvas(snap.transparentCanvas);
    setActiveSelection(null);
    setPendingLayerTransformIds([]);
    setResolutionPreview(null);
    setFreeHandRotateActive(false);
    syncHistoryMeta();
    setRevision((r) => r + 1);
  }, []);

  const handleRedo = useCallback(() => {
    if (historyIndexRef.current >= historyRef.current.length - 1) return;
    historyIndexRef.current += 1;
    const snap = historyRef.current[historyIndexRef.current];
    const restored = snapshotsToLayers(snap.layers);
    setLayers(restored);
    setActiveLayerId(snap.activeLayerId);
    setCanvasWidth(snap.width);
    setCanvasHeight(snap.height);
    setColorMode(snap.colorMode);
    setTransparentCanvas(snap.transparentCanvas);
    setActiveSelection(null);
    setPendingLayerTransformIds([]);
    setResolutionPreview(null);
    setFreeHandRotateActive(false);
    syncHistoryMeta();
    setRevision((r) => r + 1);
  }, []);

  // File Open / Save / Export / Drag-Drop
  const handleOpenFile = useCallback(async () => {
    const res = await openImageWithBridge();
    if (res.canceled) return;
    if (res.recent) setRecentPictures(res.recent);
    if (res.isPsd && res.arrayBuffer) {
      const parsed = parsePsdBufferToProject(res.arrayBuffer);
      loadProjectDocument(
        parsed.width,
        parsed.height,
        parsed.layers,
        res.fileName || 'Project.psd',
        res.filePath,
        parsed.colorMode,
        parsed.transparentCanvas
      );
      return;
    }
    if (res.dataUrl) {
      loadImageAsProjectOrLayer(
        res.dataUrl,
        res.fileName || 'Opened Image.png',
        res.filePath
      );
    }
  }, [loadProjectDocument, loadImageAsProjectOrLayer]);

  const handleOpenRecent = useCallback(
    async (item: RecentPicture) => {
      if (isElectronEnv() && window.desktopBridge && item.filePath) {
        const res = await window.desktopBridge.readImagePath(item.filePath);
        if (res.found) {
          if (res.recent) setRecentPictures(res.recent);
          if (res.isPsd && res.base64Data) {
            const parsed = parsePsdBufferToProject(base64ToArrayBuffer(res.base64Data));
            loadProjectDocument(
              parsed.width,
              parsed.height,
              parsed.layers,
              res.fileName || item.fileName,
              res.filePath,
              parsed.colorMode,
              parsed.transparentCanvas
            );
            return;
          }
          if (res.dataUrl) {
            loadImageAsProjectOrLayer(
              res.dataUrl,
              res.fileName || item.fileName,
              res.filePath
            );
            return;
          }
        }
      }
      if (item.dataUrl) {
        loadImageAsProjectOrLayer(item.dataUrl, item.fileName, item.filePath);
      } else {
        handleOpenFile();
      }
    },
    [loadProjectDocument, loadImageAsProjectOrLayer, handleOpenFile]
  );

  const handleDropFiles = useCallback(
    (files: FileList) => {
      const file = files[0];
      if (!file) return;
      if (file.name.toLowerCase().endsWith('.psd')) {
        file.arrayBuffer().then((buf) => {
          const parsed = parsePsdBufferToProject(buf);
          loadProjectDocument(
            parsed.width,
            parsed.height,
            parsed.layers,
            file.name,
            undefined,
            parsed.colorMode,
            parsed.transparentCanvas
          );
        });
        return;
      }
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          openImagePlacementPrompt(reader.result, file.name);
        }
      };
      reader.readAsDataURL(file);
    },
    [loadProjectDocument, openImagePlacementPrompt]
  );

  const getCompositedCanvas = useCallback(
    (flattenOpaqueBg?: string): HTMLCanvasElement => {
      const comp = compositeLayersToCanvas(canvasWidth, canvasHeight, layers, flattenOpaqueBg);
      if (activeSelection) {
        const ctx = comp.getContext('2d')!;
        const off = document.createElement('canvas');
        off.width = activeSelection.width;
        off.height = activeSelection.height;
        off.getContext('2d')!.putImageData(activeSelection.imageData, 0, 0);
        ctx.save();
        ctx.translate(
          activeSelection.x + activeSelection.displayWidth / 2,
          activeSelection.y + activeSelection.displayHeight / 2
        );
        ctx.rotate((activeSelection.rotationDeg * Math.PI) / 180);
        ctx.drawImage(
          off,
          -activeSelection.displayWidth / 2,
          -activeSelection.displayHeight / 2,
          activeSelection.displayWidth,
          activeSelection.displayHeight
        );
        ctx.restore();
      }
      return comp;
    },
    [canvasWidth, canvasHeight, layers, activeSelection]
  );

  const handleSave = useCallback(async () => {
    if (!hasCanvas) return;
    const ext = fileName.split('.').pop()?.toLowerCase();
    const format: ExportFormat =
      ext === 'png'
        ? 'png'
        : ext === 'jpg' || ext === 'jpeg'
        ? 'jpeg'
        : ext === 'webp'
        ? 'webp'
        : ext === 'bmp'
        ? 'bmp'
        : 'psd';

    if (format === 'psd') {
      const psdBytes = serializeProjectToPsdUint8Array(canvasWidth, canvasHeight, layers);
      const res = await saveImageWithBridge({
        filePath,
        suggestedName: fileName.endsWith('.psd') ? fileName : `${fileName.replace(/\.[^.]+$/, '')}.psd`,
        psdBytes,
        format: 'psd',
      });
      if (!res.canceled) {
        if (res.fileName) setFileName(res.fileName);
        if (res.filePath) setFilePath(res.filePath);
        if (res.recent) setRecentPictures(res.recent);
        setIsDirty(false);
      }
      return;
    }

    const flattenBg =
      format === 'jpeg' || format === 'bmp' ? resolveBaseHexColor(color2) : undefined;
    const comp = getCompositedCanvas(flattenBg);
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
  }, [hasCanvas, fileName, filePath, canvasWidth, canvasHeight, layers, color2, getCompositedCanvas]);

  const handleExport = useCallback(
    async (format: ExportFormat) => {
      if (!hasCanvas) return;
      if (format === 'psd') {
        const psdBytes = serializeProjectToPsdUint8Array(canvasWidth, canvasHeight, layers);
        await exportImageWithBridge({
          suggestedName: `${fileName.replace(/\.[^.]+$/, '')}.psd`,
          psdBytes,
          format: 'psd',
        });
        return;
      }
      const flattenBg =
        format === 'jpeg' || format === 'bmp' ? resolveBaseHexColor(color2) : undefined;
      const comp = getCompositedCanvas(flattenBg);
      const dataUrl = encodeCanvasToFormat(comp, format);
      await exportImageWithBridge({
        suggestedName: fileName,
        dataUrl,
        format,
      });
    },
    [hasCanvas, canvasWidth, canvasHeight, layers, fileName, color2, getCompositedCanvas]
  );

  // Layer Management Callbacks
  const handleSelectLayer = (id: string) => {
    setActiveLayerId(id);
  };

  const handleToggleLayerChecked = (id: string) => {
    const next = layers.map((l) => (l.id === id ? { ...l, checked: !l.checked } : l));
    setLayers(next);
    const checkedUnlocked = next.filter((l) => l.checked && !l.locked).map((l) => l.id);
    if (checkedUnlocked.length > 0) {
      transformBackupRef.current = {
        layers: layersToSnapshots(layers),
        isNewPlacement: false,
      };
      setPendingLayerTransformIds(checkedUnlocked);
    } else {
      setPendingLayerTransformIds([]);
    }
    setRevision((r) => r + 1);
  };

  const handleToggleLayerLock = (id: string) => {
    const next = layers.map((l) => (l.id === id ? { ...l, locked: !l.locked } : l));
    setLayers(next);
    pushHistorySnapshot(next, canvasWidth, canvasHeight, colorMode, transparentCanvas, activeLayerId);
    setRevision((r) => r + 1);
  };

  const handleToggleLayerVisible = (id: string) => {
    const next = layers.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l));
    setLayers(next);
    pushHistorySnapshot(next, canvasWidth, canvasHeight, colorMode, transparentCanvas, activeLayerId);
    setRevision((r) => r + 1);
  };

  const handleRenameLayer = (id: string, name: string) => {
    const next = layers.map((l) => (l.id === id ? { ...l, name } : l));
    setLayers(next);
    pushHistorySnapshot(next, canvasWidth, canvasHeight, colorMode, transparentCanvas, activeLayerId);
  };

  const handleChangeLayerBlendMode = (id: string, blendMode: BlendMode) => {
    const next = layers.map((l) => (l.id === id ? { ...l, blendMode } : l));
    setLayers(next);
    setIsDirty(true);
    pushHistorySnapshot(next, canvasWidth, canvasHeight, colorMode, transparentCanvas, activeLayerId);
    setRevision((r) => r + 1);
  };

  const handleChangeLayerOpacity = (id: string, opacity: number) => {
    const next = layers.map((l) => (l.id === id ? { ...l, opacity } : l));
    setLayers(next);
    setIsDirty(true);
    setRevision((r) => r + 1);
  };

  const handleReorderLayer = (fromLayerId: string, toBottomIndex: number) => {
    const fromIdx = layers.findIndex((l) => l.id === fromLayerId);
    if (fromIdx < 0) return;
    const movedLayer = layers[fromIdx];
    const remaining = layers.filter((l) => l.id !== fromLayerId);
    const clampedIndex = Math.max(0, Math.min(remaining.length, toBottomIndex));
    if (clampedIndex === fromIdx) return;
    remaining.splice(clampedIndex, 0, movedLayer);
    setLayers(remaining);
    setIsDirty(true);
    pushHistorySnapshot(
      remaining,
      canvasWidth,
      canvasHeight,
      colorMode,
      transparentCanvas,
      activeLayerId
    );
    setRevision((r) => r + 1);
  };

  const handleNewLayer = () => {
    if (!hasCanvas) return;
    const c = document.createElement('canvas');
    c.width = canvasWidth;
    c.height = canvasHeight;
    const newLayer: EditorLayer = {
      id: `layer-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: `Layer ${layers.length}`,
      kind: 'raster',
      canvas: c,
      x: 0,
      y: 0,
      width: canvasWidth,
      height: canvasHeight,
      rotationDeg: 0,
      opacity: 1,
      blendMode: 'normal',
      visible: true,
      locked: false,
      checked: false,
    };
    const idx = layers.findIndex((l) => l.id === activeLayerId);
    const next = [...layers];
    next.splice(idx >= 0 ? idx + 1 : next.length, 0, newLayer);
    setLayers(next);
    setActiveLayerId(newLayer.id);
    setIsDirty(true);
    pushHistorySnapshot(next, canvasWidth, canvasHeight, colorMode, transparentCanvas, newLayer.id);
    setRevision((r) => r + 1);
  };

  const handleDeleteLayer = () => {
    if (layers.length <= 1) return;
    const checkedIds = layers.filter((l) => l.checked).map((l) => l.id);
    const removeIds = checkedIds.length > 0 ? checkedIds : [activeLayerId];
    const lockedTarget = layers.find(
      (l) => removeIds.includes(l.id) && l.locked
    );
    if (lockedTarget) {
      triggerLockedNotice(
        `Layer "${lockedTarget.name}" is locked and cannot be deleted — unlock it in Layers first.`,
        lockedTarget.id
      );
      return;
    }
    const remaining = layers.filter((l) => !removeIds.includes(l.id));
    if (remaining.length === 0) return;
    const nextActive = remaining[remaining.length - 1].id;
    setLayers(remaining);
    setActiveLayerId(nextActive);
    setPendingLayerTransformIds([]);
    setIsDirty(true);
    pushHistorySnapshot(remaining, canvasWidth, canvasHeight, colorMode, transparentCanvas, nextActive);
    setRevision((r) => r + 1);
  };

  const handleDuplicateLayer = () => {
    if (!activeLayer) return;
    const dup: EditorLayer = {
      ...activeLayer,
      id: `layer-${Date.now()}-dup`,
      name: `${activeLayer.name} Copy`,
      canvas: cloneCanvasElement(activeLayer.canvas),
      locked: false,
      checked: false,
    };
    const idx = layers.findIndex((l) => l.id === activeLayer.id);
    const next = [...layers];
    next.splice(idx + 1, 0, dup);
    setLayers(next);
    setActiveLayerId(dup.id);
    setIsDirty(true);
    pushHistorySnapshot(next, canvasWidth, canvasHeight, colorMode, transparentCanvas, dup.id);
    setRevision((r) => r + 1);
  };

  const handleCopyLayer = () => {
    if (!activeLayer) return;
    setCopiedLayerSnapshot(layersToSnapshots([activeLayer])[0]);
  };

  const handlePasteLayer = () => {
    if (!copiedLayerSnapshot || !hasCanvas) return;
    const restored = snapshotsToLayers([copiedLayerSnapshot])[0];
    restored.id = `layer-${Date.now()}-paste`;
    restored.name = `${restored.name} Pasted`;
    restored.locked = false;
    restored.checked = false;
    const idx = layers.findIndex((l) => l.id === activeLayerId);
    const next = [...layers];
    next.splice(idx >= 0 ? idx + 1 : next.length, 0, restored);
    setLayers(next);
    setActiveLayerId(restored.id);
    setIsDirty(true);
    pushHistorySnapshot(next, canvasWidth, canvasHeight, colorMode, transparentCanvas, restored.id);
    setRevision((r) => r + 1);
  };

  const handleMergeSelectedLayers = () => {
    const selected = layers.filter((l) => l.checked);
    const targets = selected.length >= 2 ? selected : layers;
    if (targets.length < 2) return;
    const mergedCanvas = compositeLayersToCanvas(canvasWidth, canvasHeight, targets);
    const mergedLayer: EditorLayer = {
      id: `layer-${Date.now()}-merged`,
      name: targets[0].kind === 'canvas' ? 'Canvas' : 'Merged Layer',
      kind: targets[0].kind === 'canvas' ? 'canvas' : 'raster',
      canvas: mergedCanvas,
      x: 0,
      y: 0,
      width: canvasWidth,
      height: canvasHeight,
      rotationDeg: 0,
      opacity: 1,
      blendMode: 'normal',
      visible: true,
      locked: false,
      checked: false,
    };
    const firstIdx = layers.findIndex((l) => targets.some((t) => t.id === l.id));
    const remaining = layers.filter((l) => !targets.some((t) => t.id === l.id));
    remaining.splice(Math.max(0, firstIdx), 0, mergedLayer);
    setLayers(remaining);
    setActiveLayerId(mergedLayer.id);
    setPendingLayerTransformIds([]);
    setIsDirty(true);
    pushHistorySnapshot(remaining, canvasWidth, canvasHeight, colorMode, transparentCanvas, mergedLayer.id);
    setRevision((r) => r + 1);
  };

  const handleMergeVisibleLayers = () => {
    const visible = layers.filter((l) => l.visible);
    if (visible.length < 2) return;
    const mergedCanvas = compositeLayersToCanvas(canvasWidth, canvasHeight, visible);
    const mergedLayer: EditorLayer = {
      id: `layer-${Date.now()}-merged-vis`,
      name: 'Canvas',
      kind: 'canvas',
      canvas: mergedCanvas,
      x: 0,
      y: 0,
      width: canvasWidth,
      height: canvasHeight,
      rotationDeg: 0,
      opacity: 1,
      blendMode: 'normal',
      visible: true,
      locked: false,
      checked: false,
    };
    const hidden = layers.filter((l) => !l.visible);
    const next = [mergedLayer, ...hidden];
    setLayers(next);
    setActiveLayerId(mergedLayer.id);
    setPendingLayerTransformIds([]);
    setIsDirty(true);
    pushHistorySnapshot(next, canvasWidth, canvasHeight, colorMode, transparentCanvas, mergedLayer.id);
    setRevision((r) => r + 1);
  };

  // Shape & Text Layer Creation
  const handleCreateShapeLayer = useCallback(
    (rect: Rect) => {
      if (!hasCanvas) return;
      const shapeCanvas = renderShapeToCanvas(
        activeShapeId,
        rect.width,
        rect.height,
        outlineStyle,
        fillStyle,
        penSize,
        color1,
        color2
      );
      const newLayer: EditorLayer = {
        id: `layer-${Date.now()}-shape`,
        name: `Shape ${layers.length}`,
        kind: 'shape',
        canvas: shapeCanvas,
        x: rect.x,
        y: rect.y,
        width: shapeCanvas.width,
        height: shapeCanvas.height,
        rotationDeg: 0,
        opacity: 1,
        blendMode: 'normal',
        visible: true,
        locked: false,
        checked: false,
        shapeMeta: {
          shapeId: activeShapeId,
          outlineStyle,
          fillStyle,
          strokeWidth: penSize,
          color1,
          color2,
        },
      };

      transformBackupRef.current = {
        layers: layersToSnapshots(layers),
        isNewPlacement: true,
      };
      const idx = layers.findIndex((l) => l.id === activeLayerId);
      const next = [...layers];
      next.splice(idx >= 0 ? idx + 1 : next.length, 0, newLayer);
      setLayers(next);
      setActiveLayerId(newLayer.id);
      setPendingLayerTransformIds([newLayer.id]);
      setIsDirty(true);
      setRevision((r) => r + 1);
    },
    [
      hasCanvas,
      activeShapeId,
      outlineStyle,
      fillStyle,
      penSize,
      color1,
      color2,
      layers,
      activeLayerId,
    ]
  );

  const handleCommitTextLayer = useCallback(
    (x: number, y: number, content: string, editingLayerId?: string) => {
      const meta: TextMeta = {
        content,
        ...textStyle,
        color1,
        color2,
      };
      const rendered = renderTextMetaToCanvas(meta);

      if (editingLayerId) {
        const next = layers.map((l) =>
          l.id === editingLayerId
            ? {
                ...l,
                canvas: rendered,
                width: rendered.width,
                height: rendered.height,
                name: content.trim().slice(0, 18) || l.name,
                textMeta: meta,
              }
            : l
        );
        setLayers(next);
        setEditingTextLayerId(null);
        setIsDirty(true);
        pushHistorySnapshot(
          next,
          canvasWidth,
          canvasHeight,
          colorMode,
          transparentCanvas,
          editingLayerId
        );
        setRevision((r) => r + 1);
        return;
      }

      const newLayer: EditorLayer = {
        id: `layer-${Date.now()}-text`,
        name: `Text: ${content.trim().slice(0, 14) || 'Label'}`,
        kind: 'text',
        canvas: rendered,
        x,
        y,
        width: rendered.width,
        height: rendered.height,
        rotationDeg: 0,
        opacity: 1,
        blendMode: 'normal',
        visible: true,
        locked: false,
        checked: false,
        textMeta: meta,
      };
      const idx = layers.findIndex((l) => l.id === activeLayerId);
      const next = [...layers];
      next.splice(idx >= 0 ? idx + 1 : next.length, 0, newLayer);
      setLayers(next);
      setActiveLayerId(newLayer.id);
      setEditingTextLayerId(null);
      setIsDirty(true);
      pushHistorySnapshot(
        next,
        canvasWidth,
        canvasHeight,
        colorMode,
        transparentCanvas,
        newLayer.id
      );
      setRevision((r) => r + 1);
    },
    [
      textStyle,
      color1,
      color2,
      layers,
      activeLayerId,
      canvasWidth,
      canvasHeight,
      colorMode,
      transparentCanvas,
      pushHistorySnapshot,
    ]
  );

  // Live update text layer styling when user changes Font/Size/B/I/U/S/Background in Text tab
  const handleChangeTextStyle = (
    patch: Partial<Omit<TextMeta, 'content' | 'color1' | 'color2'>>
  ) => {
    const nextStyle = { ...textStyle, ...patch };
    setTextStyle(nextStyle);

    if (activeLayer?.kind === 'text' && activeLayer.textMeta && !activeLayer.locked) {
      const nextMeta: TextMeta = {
        ...activeLayer.textMeta,
        ...nextStyle,
        color1,
        color2,
      };
      const rendered = renderTextMetaToCanvas(nextMeta);
      const next = layers.map((l) =>
        l.id === activeLayer.id
          ? {
              ...l,
              canvas: rendered,
              width: rendered.width,
              height: rendered.height,
              textMeta: nextMeta,
            }
          : l
      );
      setLayers(next);
      setIsDirty(true);
      setRevision((r) => r + 1);
    }
  };

  // Selection & Clipboard Operations (Strictly blocked on locked layers)
  const handleSelectAll = useCallback(() => {
    if (!hasCanvas || !activeLayer) return;
    if (activeLayer.locked) {
      triggerLockedNotice(
        `Layer "${activeLayer.name}" is locked — unlock it in Layers before selecting or modifying pixels.`,
        activeLayer.id
      );
      return;
    }
    if (activeSelection) commitActiveSelection();
    selectionBackupRef.current = layersToSnapshots(layers);
    const ctx = activeLayer.canvas.getContext('2d')!;
    const imageData = ctx.getImageData(
      0,
      0,
      activeLayer.canvas.width,
      activeLayer.canvas.height
    );
    if (transparentCanvas || activeLayer.kind !== 'canvas') {
      ctx.clearRect(0, 0, activeLayer.canvas.width, activeLayer.canvas.height);
    } else {
      ctx.fillStyle = resolveBaseHexColor(color2);
      ctx.fillRect(0, 0, activeLayer.canvas.width, activeLayer.canvas.height);
    }
    setActiveSelection({
      id: Date.now(),
      layerId: activeLayer.id,
      x: activeLayer.x,
      y: activeLayer.y,
      width: activeLayer.canvas.width,
      height: activeLayer.canvas.height,
      displayWidth: activeLayer.width,
      displayHeight: activeLayer.height,
      imageData,
      rotationDeg: 0,
      transparent: transparentSelection,
    });
    setRevision((r) => r + 1);
  }, [
    hasCanvas,
    activeLayer,
    triggerLockedNotice,
    activeSelection,
    commitActiveSelection,
    layers,
    transparentCanvas,
    color2,
    transparentSelection,
  ]);

  const handleInvertSelection = useCallback(() => {
    if (!hasCanvas || !activeSelection || !activeLayer) return;
    if (activeLayer.locked) {
      triggerLockedNotice(
        `Layer "${activeLayer.name}" is locked — unlock it in Layers before modifying selection.`,
        activeLayer.id
      );
      return;
    }
    const ctx = activeLayer.canvas.getContext('2d')!;
    const w = activeLayer.canvas.width;
    const h = activeLayer.canvas.height;

    const invMask = new Uint8Array(w * h);
    invMask.fill(1);
    const ox = Math.round(activeSelection.x - activeLayer.x);
    const oy = Math.round(activeSelection.y - activeLayer.y);

    for (let sy = 0; sy < activeSelection.height; sy++) {
      const cy = oy + sy;
      if (cy < 0 || cy >= h) continue;
      for (let sx = 0; sx < activeSelection.width; sx++) {
        const cx = ox + sx;
        if (cx < 0 || cx >= w) continue;
        const inside = activeSelection.mask
          ? activeSelection.mask[sy * activeSelection.width + sx] === 1
          : true;
        if (inside) invMask[cy * w + cx] = 0;
      }
    }

    // Re-stamp activeSelection first
    const off = document.createElement('canvas');
    off.width = activeSelection.width;
    off.height = activeSelection.height;
    off.getContext('2d')!.putImageData(activeSelection.imageData, 0, 0);
    ctx.drawImage(off, ox, oy, activeSelection.displayWidth, activeSelection.displayHeight);

    const fullData = ctx.getImageData(0, 0, w, h);
    const cleared = ctx.getImageData(0, 0, w, h);
    const { r: r2, g: g2, b: b2 } = hexToRgb(color2);
    const clearAlpha = transparentCanvas || activeLayer.kind !== 'canvas';

    for (let i = 0; i < invMask.length; i++) {
      if (invMask[i] === 1) {
        if (clearAlpha) {
          cleared.data[i * 4] = 0;
          cleared.data[i * 4 + 1] = 0;
          cleared.data[i * 4 + 2] = 0;
          cleared.data[i * 4 + 3] = 0;
        } else {
          cleared.data[i * 4] = r2;
          cleared.data[i * 4 + 1] = g2;
          cleared.data[i * 4 + 2] = b2;
          cleared.data[i * 4 + 3] = 255;
        }
      }
    }
    ctx.putImageData(cleared, 0, 0);

    setActiveSelection({
      id: Date.now(),
      layerId: activeLayer.id,
      x: activeLayer.x,
      y: activeLayer.y,
      width: w,
      height: h,
      displayWidth: w,
      displayHeight: h,
      imageData: fullData,
      mask: invMask,
      contourPath: traceMaskContourSvgPath(invMask, w, h, 1),
      rotationDeg: 0,
      transparent: transparentSelection,
      modified: true,
    });
    pushHistorySnapshot(layers, canvasWidth, canvasHeight, colorMode, transparentCanvas, activeLayer.id);
    setRevision((r) => r + 1);
  }, [
    hasCanvas,
    activeSelection,
    activeLayer,
    color2,
    transparentCanvas,
    transparentSelection,
    pushHistorySnapshot,
    layers,
    canvasWidth,
    canvasHeight,
    colorMode,
  ]);

  const handleDeleteSelection = useCallback(() => {
    if (!activeSelection) return;
    const target = layers.find((l) => l.id === activeSelection.layerId) || activeLayer;
    if (target?.locked) {
      triggerLockedNotice(
        `Layer "${target.name}" is locked — unlock it in Layers before deleting pixels.`,
        target.id
      );
      return;
    }
    selectionBackupRef.current = null;
    setActiveSelection(null);
    setFreeHandRotateActive(false);
    setIsDirty(true);
    pushHistorySnapshot(layers, canvasWidth, canvasHeight, colorMode, transparentCanvas, activeLayerId);
    setRevision((r) => r + 1);
  }, [
    activeSelection,
    activeLayer,
    triggerLockedNotice,
    pushHistorySnapshot,
    layers,
    canvasWidth,
    canvasHeight,
    colorMode,
    transparentCanvas,
    activeLayerId,
  ]);

  const handleCopy = useCallback(() => {
    if (!activeSelection) return;
    const off = document.createElement('canvas');
    off.width = Math.max(1, Math.round(activeSelection.displayWidth));
    off.height = Math.max(1, Math.round(activeSelection.displayHeight));
    const tmp = document.createElement('canvas');
    tmp.width = activeSelection.width;
    tmp.height = activeSelection.height;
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
    tmp.getContext('2d')!.putImageData(imgCopy, 0, 0);
    const octx = off.getContext('2d')!;
    octx.imageSmoothingEnabled = false;
    octx.drawImage(tmp, 0, 0, off.width, off.height);
    setClipboardBuffer(octx.getImageData(0, 0, off.width, off.height));
  }, [activeSelection]);

  const handleCut = useCallback(() => {
    if (!activeSelection) return;
    const target = layers.find((l) => l.id === activeSelection.layerId) || activeLayer;
    if (target?.locked) {
      triggerLockedNotice(
        `Layer "${target.name}" is locked — unlock it in Layers before cutting pixels.`,
        target.id
      );
      return;
    }
    handleCopy();
    handleDeleteSelection();
  }, [activeSelection, layers, activeLayer, triggerLockedNotice, handleCopy, handleDeleteSelection]);

  const handlePaste = useCallback(() => {
    if (!clipboardBuffer) return;
    if (!hasCanvas) {
      createBlankCanvas(clipboardBuffer.width, clipboardBuffer.height, unit, colorMode, true);
      return;
    }
    if (activeSelection) commitActiveSelection();

    // If active layer is locked, insert pasted pixels on a new independent layer above it
    if (activeLayer?.locked) {
      const pastedCanvas = document.createElement('canvas');
      pastedCanvas.width = clipboardBuffer.width;
      pastedCanvas.height = clipboardBuffer.height;
      pastedCanvas.getContext('2d')!.putImageData(clipboardBuffer, 0, 0);
      const newLayer: EditorLayer = {
        id: `layer-${Date.now()}-paste`,
        name: `Pasted ${layers.length}`,
        kind: 'image',
        canvas: pastedCanvas,
        x: 0,
        y: 0,
        width: clipboardBuffer.width,
        height: clipboardBuffer.height,
        rotationDeg: 0,
        opacity: 1,
        blendMode: 'normal',
        visible: true,
        locked: false,
        checked: false,
      };
      transformBackupRef.current = {
        layers: layersToSnapshots(layers),
        isNewPlacement: true,
      };
      const idx = layers.findIndex((l) => l.id === activeLayerId);
      const next = [...layers];
      next.splice(idx >= 0 ? idx + 1 : next.length, 0, newLayer);
      setLayers(next);
      setActiveLayerId(newLayer.id);
      setPendingLayerTransformIds([newLayer.id]);
      setIsDirty(true);
      setRevision((r) => r + 1);
      return;
    }

    const targetId = activeLayer?.id || layers[0]?.id || '';
    selectionBackupRef.current = layersToSnapshots(layers);
    setActiveSelection({
      id: Date.now(),
      layerId: targetId,
      x: 0,
      y: 0,
      width: clipboardBuffer.width,
      height: clipboardBuffer.height,
      displayWidth: clipboardBuffer.width,
      displayHeight: clipboardBuffer.height,
      imageData: new ImageData(
        new Uint8ClampedArray(clipboardBuffer.data),
        clipboardBuffer.width,
        clipboardBuffer.height
      ),
      rotationDeg: 0,
      transparent: transparentSelection,
      modified: true,
    });
    setRevision((r) => r + 1);
  }, [
    clipboardBuffer,
    hasCanvas,
    createBlankCanvas,
    unit,
    colorMode,
    activeSelection,
    commitActiveSelection,
    activeLayer,
    layers,
    activeLayerId,
    transparentSelection,
  ]);

  const handlePasteFromFile = useCallback(async () => {
    const res = await openImageWithBridge();
    if (res.canceled || !res.dataUrl) return;
    openImagePlacementPrompt(
      res.dataUrl,
      res.fileName || 'Inserted Image.png'
    );
  }, [openImagePlacementPrompt]);

  // Crop, Selection-Aware Resize & Rotate (Strictly enforce layer locks)
  const handleCrop = useCallback(() => {
    if (!activeSelection) return;
    const lockedLayer = layers.find((l) => l.locked);
    if (lockedLayer) {
      triggerLockedNotice(
        `Layer "${lockedLayer.name}" is locked — unlock it in Layers before cropping.`,
        lockedLayer.id
      );
      return;
    }
    const nw = Math.max(1, Math.round(activeSelection.displayWidth));
    const nh = Math.max(1, Math.round(activeSelection.displayHeight));
    const off = document.createElement('canvas');
    off.width = activeSelection.width;
    off.height = activeSelection.height;
    off.getContext('2d')!.putImageData(activeSelection.imageData, 0, 0);

    const base = document.createElement('canvas');
    base.width = nw;
    base.height = nh;
    const ctx = base.getContext('2d')!;
    if (!transparentCanvas) {
      ctx.fillStyle = resolveBaseHexColor(color2);
      ctx.fillRect(0, 0, nw, nh);
    }
    ctx.save();
    ctx.translate(nw / 2, nh / 2);
    ctx.rotate((activeSelection.rotationDeg * Math.PI) / 180);
    ctx.drawImage(off, -nw / 2, -nh / 2, nw, nh);
    ctx.restore();

    const croppedLayer: EditorLayer = {
      id: `layer-${Date.now()}-crop`,
      name: 'Canvas',
      kind: 'canvas',
      canvas: base,
      x: 0,
      y: 0,
      width: nw,
      height: nh,
      rotationDeg: 0,
      opacity: 1,
      blendMode: 'normal',
      visible: true,
      locked: false,
      checked: false,
    };
    const nextLayers = [croppedLayer];
    setLayers(nextLayers);
    setActiveLayerId(croppedLayer.id);
    setCanvasWidth(nw);
    setCanvasHeight(nh);
    setActiveSelection(null);
    setFreeHandRotateActive(false);
    setIsDirty(true);
    pushHistorySnapshot(nextLayers, nw, nh, colorMode, transparentCanvas, croppedLayer.id);
    setRevision((r) => r + 1);
  }, [activeSelection, layers, triggerLockedNotice, transparentCanvas, color2, colorMode, pushHistorySnapshot]);

  const resolveResizeTarget = useCallback(() => {
    if (activeSelection) {
      const selLayer = layers.find((l) => l.id === activeSelection.layerId) || activeLayer;
      return {
        scope: 'selection' as const,
        targetLayers: selLayer ? [selLayer] : [],
        lockedTarget: selLayer?.locked ? selLayer : null,
        bounds: {
          x: activeSelection.x,
          y: activeSelection.y,
          width: Math.max(1, Math.round(activeSelection.displayWidth)),
          height: Math.max(1, Math.round(activeSelection.displayHeight)),
        },
        targetLabel: selLayer?.name,
      };
    }

    const checkedLayers = layers.filter((l) => l.checked);
    const pendingTargets =
      pendingLayerTransformIds.length > 0
        ? layers.filter((l) => pendingLayerTransformIds.includes(l.id))
        : [];
    const targetLayers =
      pendingTargets.length > 0
        ? pendingTargets
        : checkedLayers.length > 0
        ? checkedLayers
        : activeLayer
        ? [activeLayer]
        : [];

    const isCanvasTarget =
      pendingTargets.length === 0 &&
      checkedLayers.length === 0 &&
      activeLayer?.kind === 'canvas';

    if (isCanvasTarget) {
      const canvasLayer =
        targetLayers[0] || layers.find((l) => l.kind === 'canvas') || activeLayer;
      return {
        scope: 'canvas' as const,
        targetLayers: canvasLayer ? [canvasLayer] : [],
        lockedTarget: canvasLayer?.locked ? canvasLayer : null,
        bounds: { x: 0, y: 0, width: canvasWidth, height: canvasHeight },
        targetLabel: canvasLayer?.name || 'Canvas',
      };
    }

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const l of targetLayers) {
      minX = Math.min(minX, l.x);
      minY = Math.min(minY, l.y);
      maxX = Math.max(maxX, l.x + l.width);
      maxY = Math.max(maxY, l.y + l.height);
    }
    const width = Number.isFinite(minX) ? Math.max(1, Math.round(maxX - minX)) : canvasWidth;
    const height = Number.isFinite(minY) ? Math.max(1, Math.round(maxY - minY)) : canvasHeight;
    const lockedTarget = targetLayers.find((l) => l.locked) || null;

    return {
      scope: 'layer' as const,
      targetLayers,
      lockedTarget,
      bounds: {
        x: Number.isFinite(minX) ? minX : 0,
        y: Number.isFinite(minY) ? minY : 0,
        width,
        height,
      },
      targetLabel:
        targetLayers.length === 1 ? targetLayers[0].name : `${targetLayers.length} layers`,
    };
  }, [
    activeSelection,
    layers,
    activeLayer,
    pendingLayerTransformIds,
    canvasWidth,
    canvasHeight,
  ]);

  const applyFullCanvasResize = useCallback(
    (targetW: number, targetH: number, mode: ResizeFitMode = 'stretch') => {
      const lockedLayer = layers.find((l) => l.locked);
      if (lockedLayer) {
        triggerLockedNotice(
          `Cannot resize canvas while layer "${lockedLayer.name}" is locked — unlock it in Layers first.`,
          lockedLayer.id
        );
        return;
      }

      const sx = targetW / Math.max(1, canvasWidth);
      const sy = targetH / Math.max(1, canvasHeight);
      const nextLayers = layers.map((l) => {
        if (l.kind === 'canvas') {
          const resized = resizeCanvasContent(
            l.canvas,
            targetW,
            targetH,
            mode,
            transparentCanvas ? null : resolveBaseHexColor(color2)
          );
          return {
            ...l,
            canvas: resized,
            x: 0,
            y: 0,
            width: targetW,
            height: targetH,
          };
        }
        const nw = Math.max(1, Math.round(l.width * sx));
        const nh = Math.max(1, Math.round(l.height * sy));
        return bakeLayerToWorkingBuffer({
          ...l,
          x: Math.round(l.x * sx),
          y: Math.round(l.y * sy),
          width: nw,
          height: nh,
        });
      });

      setLayers(nextLayers);
      setCanvasWidth(targetW);
      setCanvasHeight(targetH);
      setIsDirty(true);
      pushHistorySnapshot(
        nextLayers,
        targetW,
        targetH,
        colorMode,
        transparentCanvas,
        activeLayerId
      );
      setRevision((r) => r + 1);
    },
    [
      layers,
      triggerLockedNotice,
      canvasWidth,
      canvasHeight,
      transparentCanvas,
      color2,
      colorMode,
      activeLayerId,
      pushHistorySnapshot,
    ]
  );

  const applyCanvasOrSelectionResize = useCallback(
    (targetW: number, targetH: number, mode: ResizeFitMode = 'stretch') => {
      const resolved = resolveResizeTarget();

      // Selection-aware Resize: resize ONLY selected pixels without altering canvas size
      if (resolved.scope === 'selection' && activeSelection) {
        if (resolved.lockedTarget) {
          triggerLockedNotice(
            `Layer "${resolved.lockedTarget.name}" is locked — unlock it in Layers before resizing.`,
            resolved.lockedTarget.id
          );
          return;
        }
        const resampled = resampleSelectionData(
          activeSelection.imageData,
          targetW,
          targetH,
          activeSelection.mask
        );
        setActiveSelection({
          ...activeSelection,
          width: targetW,
          height: targetH,
          displayWidth: targetW,
          displayHeight: targetH,
          imageData: resampled.imageData,
          mask: resampled.mask,
          contourPath: resampled.mask
            ? traceMaskContourSvgPath(resampled.mask, targetW, targetH, 1)
            : undefined,
          modified: true,
        });
        setRevision((r) => r + 1);
        return;
      }

      if (resolved.lockedTarget) {
        triggerLockedNotice(
          `Cannot resize while layer "${resolved.lockedTarget.name}" is locked — unlock it in Layers first.`,
          resolved.lockedTarget.id
        );
        return;
      }

      // Layer-scoped Resize: scale & bake ONLY targeted non-Canvas layer(s), keeping Canvas dimensions intact
      if (resolved.scope === 'layer') {
        const targetIds = new Set(resolved.targetLayers.map((l) => l.id));
        const sx = targetW / Math.max(1, resolved.bounds.width);
        const sy = targetH / Math.max(1, resolved.bounds.height);
        const nextLayers = layers.map((l) => {
          if (!targetIds.has(l.id) || l.locked) return l;
          const nx = Math.round(resolved.bounds.x + (l.x - resolved.bounds.x) * sx);
          const ny = Math.round(resolved.bounds.y + (l.y - resolved.bounds.y) * sy);
          const nw = Math.max(1, Math.round(l.width * sx));
          const nh = Math.max(1, Math.round(l.height * sy));
          if (l.kind === 'text') {
            const scaledCanvas = resizeCanvasContent(l.canvas, nw, nh, 'stretch', null);
            return {
              ...l,
              canvas: scaledCanvas,
              x: nx,
              y: ny,
              width: nw,
              height: nh,
              rotationDeg: 0,
              textMeta: l.textMeta
                ? {
                    ...l.textMeta,
                    fontSize: Math.max(8, Math.round(l.textMeta.fontSize * sy)),
                  }
                : undefined,
            };
          }
          return bakeLayerToWorkingBuffer({
            ...l,
            x: nx,
            y: ny,
            width: nw,
            height: nh,
          });
        });

        transformBackupRef.current = null;
        setLayers(nextLayers);
        setPendingLayerTransformIds([]);
        setFreeHandRotateActive(false);
        setIsDirty(true);
        pushHistorySnapshot(
          nextLayers,
          canvasWidth,
          canvasHeight,
          colorMode,
          transparentCanvas,
          activeLayerId
        );
        setRevision((r) => r + 1);
        return;
      }

      // Canvas-scoped Resize: Canvas itself is targeted and unlocked
      const sx = targetW / Math.max(1, canvasWidth);
      const sy = targetH / Math.max(1, canvasHeight);
      const nextLayers = layers.map((l) => {
        if (l.locked) return l;
        if (l.kind === 'canvas') {
          const resized = resizeCanvasContent(
            l.canvas,
            targetW,
            targetH,
            mode,
            transparentCanvas ? null : resolveBaseHexColor(color2)
          );
          return {
            ...l,
            canvas: resized,
            x: 0,
            y: 0,
            width: targetW,
            height: targetH,
          };
        }
        const nw = Math.max(1, Math.round(l.width * sx));
        const nh = Math.max(1, Math.round(l.height * sy));
        return bakeLayerToWorkingBuffer({
          ...l,
          x: Math.round(l.x * sx),
          y: Math.round(l.y * sy),
          width: nw,
          height: nh,
        });
      });

      setLayers(nextLayers);
      setCanvasWidth(targetW);
      setCanvasHeight(targetH);
      setIsDirty(true);
      pushHistorySnapshot(
        nextLayers,
        targetW,
        targetH,
        colorMode,
        transparentCanvas,
        activeLayerId
      );
      setRevision((r) => r + 1);
    },
    [
      resolveResizeTarget,
      activeSelection,
      triggerLockedNotice,
      layers,
      canvasWidth,
      canvasHeight,
      transparentCanvas,
      color2,
      colorMode,
      activeLayerId,
      pushHistorySnapshot,
    ]
  );

  const handleOpenResizeModal = useCallback(() => {
    if (!hasCanvas) return;
    const resolved = resolveResizeTarget();
    if (resolved.lockedTarget) {
      const targetWord =
        resolved.scope === 'canvas' ? 'resizing the canvas' : 'resizing';
      triggerLockedNotice(
        `Layer "${resolved.lockedTarget.name}" is locked — unlock it in Layers before ${targetWord}.`,
        resolved.lockedTarget.id
      );
      return;
    }
    setActiveModal('resize');
  }, [hasCanvas, resolveResizeTarget, triggerLockedNotice]);

  const rotateByExactAngle = useCallback(
    (deg: number) => {
      if (activeSelection) {
        const selLayer = layers.find((l) => l.id === activeSelection.layerId) || activeLayer;
        if (selLayer?.locked) {
          triggerLockedNotice(
            `Layer "${selLayer.name}" is locked — unlock it in Layers before rotating.`,
            selLayer.id
          );
          return;
        }
        setActiveSelection({
          ...activeSelection,
          rotationDeg: activeSelection.rotationDeg + deg,
          modified: true,
        });
        setRevision((r) => r + 1);
        return;
      }

      const rad = (deg * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);

      if (pendingLayerTransformIds.length > 0) {
        const targets = layers.filter((l) => pendingLayerTransformIds.includes(l.id));
        const lockedTarget = targets.find((l) => l.locked);
        if (lockedTarget) {
          triggerLockedNotice(
            `Layer "${lockedTarget.name}" is locked — unlock it in Layers before rotating.`,
            lockedTarget.id
          );
          return;
        }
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
        const gcx = (minX + maxX) / 2;
        const gcy = (minY + maxY) / 2;
        const idSet = new Set(targets.map((t) => t.id));
        setLayers((prev) =>
          prev.map((l) => {
            if (!idSet.has(l.id) || l.locked) return l;
            const dx = l.x + l.width / 2 - gcx;
            const dy = l.y + l.height / 2 - gcy;
            const ncx = gcx + dx * cos - dy * sin;
            const ncy = gcy + dx * sin + dy * cos;
            return {
              ...l,
              x: Math.round(ncx - l.width / 2),
              y: Math.round(ncy - l.height / 2),
              rotationDeg: l.rotationDeg + deg,
            };
          })
        );
        setRevision((r) => r + 1);
        return;
      }

      const checkedLayers = layers.filter((l) => l.checked);
      const isCanvasTarget = checkedLayers.length === 0 && activeLayer?.kind === 'canvas';

      // Target-scoped layer(s) rotation without flattening stack or resizing Canvas
      if (!isCanvasTarget) {
        const targets =
          checkedLayers.length > 0 ? checkedLayers : activeLayer ? [activeLayer] : [];
        const lockedTarget = targets.find((l) => l.locked);
        if (lockedTarget) {
          triggerLockedNotice(
            `Layer "${lockedTarget.name}" is locked — unlock it in Layers before rotating.`,
            lockedTarget.id
          );
          return;
        }
        if (targets.length === 0) return;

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
        const gcx = (minX + maxX) / 2;
        const gcy = (minY + maxY) / 2;
        const targetIds = new Set(targets.map((t) => t.id));

        const nextLayers = layers.map((l) => {
          if (!targetIds.has(l.id)) return l;
          const dx = l.x + l.width / 2 - gcx;
          const dy = l.y + l.height / 2 - gcy;
          const ncx = gcx + dx * cos - dy * sin;
          const ncy = gcy + dx * sin + dy * cos;
          const updated = {
            ...l,
            x: Math.round(ncx - l.width / 2),
            y: Math.round(ncy - l.height / 2),
            rotationDeg: l.rotationDeg + deg,
          };
          return l.kind === 'image' || l.kind === 'shape' || l.kind === 'raster'
            ? bakeLayerToWorkingBuffer(updated)
            : updated;
        });

        setLayers(nextLayers);
        setIsDirty(true);
        pushHistorySnapshot(
          nextLayers,
          canvasWidth,
          canvasHeight,
          colorMode,
          transparentCanvas,
          activeLayerId
        );
        setRevision((r) => r + 1);
        return;
      }

      // Canvas-level rotation across all layers WITHOUT flattening the layer stack
      const lockedLayer = layers.find((l) => l.locked);
      if (lockedLayer) {
        triggerLockedNotice(
          `Layer "${lockedLayer.name}" is locked — unlock it in Layers before rotating the canvas.`,
          lockedLayer.id
        );
        return;
      }

      const absCos = Math.abs(cos);
      const absSin = Math.abs(sin);
      const newW = Math.max(1, Math.round(canvasWidth * absCos + canvasHeight * absSin));
      const newH = Math.max(1, Math.round(canvasWidth * absSin + canvasHeight * absCos));
      const oldCx = canvasWidth / 2;
      const oldCy = canvasHeight / 2;
      const newCx = newW / 2;
      const newCy = newH / 2;

      const nextLayers = layers.map((l) => {
        if (l.kind === 'canvas') {
          const out = document.createElement('canvas');
          out.width = newW;
          out.height = newH;
          const octx = out.getContext('2d')!;
          octx.imageSmoothingEnabled = false;
          if (!transparentCanvas) {
            octx.fillStyle = resolveBaseHexColor(color2);
            octx.fillRect(0, 0, newW, newH);
          }
          octx.translate(newCx, newCy);
          octx.rotate(rad);
          octx.drawImage(
            l.canvas,
            -l.width / 2 + (l.x + l.width / 2 - oldCx),
            -l.height / 2 + (l.y + l.height / 2 - oldCy),
            l.width,
            l.height
          );
          return {
            ...l,
            canvas: out,
            x: 0,
            y: 0,
            width: newW,
            height: newH,
            rotationDeg: 0,
          };
        }
        const dx = l.x + l.width / 2 - oldCx;
        const dy = l.y + l.height / 2 - oldCy;
        const ncx = newCx + dx * cos - dy * sin;
        const ncy = newCy + dx * sin + dy * cos;
        const updated = {
          ...l,
          x: Math.round(ncx - l.width / 2),
          y: Math.round(ncy - l.height / 2),
          rotationDeg: l.rotationDeg + deg,
        };
        return l.kind === 'image' || l.kind === 'shape' || l.kind === 'raster'
          ? bakeLayerToWorkingBuffer(updated)
          : updated;
      });

      setLayers(nextLayers);
      setCanvasWidth(newW);
      setCanvasHeight(newH);
      setIsDirty(true);
      pushHistorySnapshot(
        nextLayers,
        newW,
        newH,
        colorMode,
        transparentCanvas,
        activeLayerId
      );
      setRevision((r) => r + 1);
    },
    [
      activeSelection,
      activeLayer,
      triggerLockedNotice,
      pendingLayerTransformIds,
      canvasWidth,
      canvasHeight,
      layers,
      transparentCanvas,
      color2,
      colorMode,
      activeLayerId,
      pushHistorySnapshot,
    ]
  );

  const flipCanvasOrSelection = useCallback(
    (axis: 'horizontal' | 'vertical') => {
      if (activeSelection) {
        const selLayer = layers.find((l) => l.id === activeSelection.layerId) || activeLayer;
        if (selLayer?.locked) {
          triggerLockedNotice(
            `Layer "${selLayer.name}" is locked — unlock it in Layers before flipping.`,
            selLayer.id
          );
          return;
        }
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

        let flippedMask = activeSelection.mask;
        let flippedContour = activeSelection.contourPath;
        if (activeSelection.mask) {
          const w = activeSelection.width;
          const h = activeSelection.height;
          const nextMask = new Uint8Array(w * h);
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              const sx = axis === 'horizontal' ? w - 1 - x : x;
              const sy = axis === 'vertical' ? h - 1 - y : y;
              nextMask[y * w + x] = activeSelection.mask[sy * w + sx];
            }
          }
          flippedMask = nextMask;
          flippedContour = traceMaskContourSvgPath(nextMask, w, h, 1);
        }

        setActiveSelection({
          ...activeSelection,
          imageData: octx.getImageData(0, 0, off.width, off.height),
          mask: flippedMask,
          contourPath: flippedContour,
          modified: true,
        });
        setRevision((r) => r + 1);
        return;
      }

      const checkedLayers = layers.filter((l) => l.checked);
      const pendingTargets =
        pendingLayerTransformIds.length > 0
          ? layers.filter((l) => pendingLayerTransformIds.includes(l.id))
          : [];
      const targets =
        pendingTargets.length > 0
          ? pendingTargets
          : checkedLayers.length > 0
          ? checkedLayers
          : activeLayer
          ? [activeLayer]
          : [];
      const isCanvasTarget =
        pendingTargets.length === 0 &&
        checkedLayers.length === 0 &&
        activeLayer?.kind === 'canvas';

      const lockedLayer = isCanvasTarget
        ? layers.find((l) => l.locked)
        : targets.find((l) => l.locked);
      if (lockedLayer) {
        triggerLockedNotice(
          `Layer "${lockedLayer.name}" is locked — unlock it in Layers before flipping.`,
          lockedLayer.id
        );
        return;
      }

      let boundMinX = 0;
      let boundMaxX = canvasWidth;
      let boundMinY = 0;
      let boundMaxY = canvasHeight;

      if (!isCanvasTarget) {
        if (targets.length === 0) return;
        boundMinX = Infinity;
        boundMinY = Infinity;
        boundMaxX = -Infinity;
        boundMaxY = -Infinity;
        for (const t of targets) {
          boundMinX = Math.min(boundMinX, t.x);
          boundMinY = Math.min(boundMinY, t.y);
          boundMaxX = Math.max(boundMaxX, t.x + t.width);
          boundMaxY = Math.max(boundMaxY, t.y + t.height);
        }
      }

      const targetIds = new Set(targets.map((t) => t.id));
      const nextLayers = layers.map((l) => {
        if (!isCanvasTarget && !targetIds.has(l.id)) return l;
        const off = document.createElement('canvas');
        off.width = l.canvas.width;
        off.height = l.canvas.height;
        const octx = off.getContext('2d')!;
        octx.imageSmoothingEnabled = false;
        octx.translate(
          axis === 'horizontal' ? off.width : 0,
          axis === 'vertical' ? off.height : 0
        );
        octx.scale(axis === 'horizontal' ? -1 : 1, axis === 'vertical' ? -1 : 1);
        octx.drawImage(l.canvas, 0, 0);
        return {
          ...l,
          canvas: off,
          x:
            axis === 'horizontal'
              ? Math.round(boundMinX + (boundMaxX - (l.x + l.width)))
              : l.x,
          y:
            axis === 'vertical'
              ? Math.round(boundMinY + (boundMaxY - (l.y + l.height)))
              : l.y,
          rotationDeg: l.rotationDeg !== 0 ? -l.rotationDeg : 0,
        };
      });

      setLayers(nextLayers);
      setIsDirty(true);
      if (pendingLayerTransformIds.length === 0) {
        pushHistorySnapshot(
          nextLayers,
          canvasWidth,
          canvasHeight,
          colorMode,
          transparentCanvas,
          activeLayerId
        );
      }
      setRevision((r) => r + 1);
    },
    [
      activeSelection,
      activeLayer,
      triggerLockedNotice,
      pendingLayerTransformIds,
      layers,
      canvasWidth,
      canvasHeight,
      colorMode,
      transparentCanvas,
      activeLayerId,
      pushHistorySnapshot,
    ]
  );

  const handleEnableFreeHandRotate = useCallback(() => {
    if (!hasCanvas) return;
    if (!activeSelection && pendingLayerTransformIds.length === 0) {
      if (!activeLayer || activeLayer.locked) {
        triggerLockedNotice(
          `Layer "${activeLayer?.name || 'Canvas'}" is locked — unlock it in Layers before rotating.`,
          activeLayer?.id
        );
        return;
      }
      if (activeLayer.kind !== 'canvas') {
        transformBackupRef.current = {
          layers: layersToSnapshots(layers),
          isNewPlacement: false,
        };
        setPendingLayerTransformIds([activeLayer.id]);
      } else {
        handleSelectAll();
      }
    }
    setFreeHandRotateActive(true);
  }, [
    hasCanvas,
    activeSelection,
    pendingLayerTransformIds,
    activeLayer,
    triggerLockedNotice,
    layers,
    handleSelectAll,
  ]);

  // Select by Resolution workflow
  const handleConfirmSelectByResolution = useCallback(
    (
      reqWidth: number,
      reqHeight: number,
      aspectRatioLabel: string,
      autoResizeOriginal: boolean
    ) => {
      setActiveModal(null);
      if (!hasCanvas) {
        createBlankCanvas(reqWidth, reqHeight, unit, colorMode, true);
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
      if (pendingLayerTransformIds.length > 0) commitLayerTransform();

      let nextW = canvasWidth;
      let nextH = canvasHeight;

      if (autoResizeOriginal && (reqWidth > canvasWidth || reqHeight > canvasHeight)) {
        const scale = Math.max(reqWidth / canvasWidth, reqHeight / canvasHeight);
        nextW = Math.max(reqWidth, Math.ceil(canvasWidth * scale));
        nextH = Math.max(reqHeight, Math.ceil(canvasHeight * scale));
        applyFullCanvasResize(nextW, nextH, 'stretch');
      }

      const clampedW = Math.min(reqWidth, nextW);
      const clampedH = Math.min(reqHeight, nextH);
      setResolutionPreview({
        x: Math.max(0, Math.round((nextW - clampedW) / 2)),
        y: Math.max(0, Math.round((nextH - clampedH) / 2)),
        width: clampedW,
        height: clampedH,
        aspectRatioLabel,
      });
    },
    [
      hasCanvas,
      createBlankCanvas,
      unit,
      colorMode,
      activeSelection,
      commitActiveSelection,
      pendingLayerTransformIds,
      commitLayerTransform,
      canvasWidth,
      canvasHeight,
      applyFullCanvasResize,
    ]
  );

  const handleCommitResolutionPreview = useCallback(() => {
    if (!resolutionPreview || !activeLayer) return;
    if (activeLayer.locked) {
      triggerLockedNotice(
        `Layer "${activeLayer.name}" is locked — unlock it in Layers before extracting a selection.`,
        activeLayer.id
      );
      return;
    }
    const { x, y, width, height } = resolutionPreview;
    selectionBackupRef.current = layersToSnapshots(layers);

    const ctx = activeLayer.canvas.getContext('2d')!;
    const lx = Math.max(0, Math.round(x - activeLayer.x));
    const ly = Math.max(0, Math.round(y - activeLayer.y));
    const maxW = Math.max(1, Math.min(width, activeLayer.canvas.width - lx));
    const maxH = Math.max(1, Math.min(height, activeLayer.canvas.height - ly));
    const imageData = ctx.getImageData(lx, ly, maxW, maxH);

    if (transparentCanvas || activeLayer.kind !== 'canvas') {
      ctx.clearRect(lx, ly, maxW, maxH);
    } else {
      ctx.fillStyle = resolveBaseHexColor(color2);
      ctx.fillRect(lx, ly, maxW, maxH);
    }

    setActiveSelection({
      id: Date.now(),
      layerId: activeLayer.id,
      x: activeLayer.x + lx,
      y: activeLayer.y + ly,
      width: maxW,
      height: maxH,
      displayWidth: maxW,
      displayHeight: maxH,
      imageData,
      rotationDeg: 0,
      transparent: transparentSelection,
    });
    setResolutionPreview(null);
    setSelectedShapeTool('rect');
    setActiveTool('rect');
    setRevision((r) => r + 1);
  }, [
    resolutionPreview,
    activeLayer,
    triggerLockedNotice,
    layers,
    transparentCanvas,
    color2,
    transparentSelection,
  ]);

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

  // Universal Keyboard Shortcuts (Enter confirms, Esc cancels across previews/selections/transforms)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if (activeModal) return;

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
          const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
          const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
          setResolutionPreview((prev) =>
            prev
              ? {
                  ...prev,
                  x: Math.max(0, Math.min(canvasWidth - prev.width, prev.x + dx)),
                  y: Math.max(0, Math.min(canvasHeight - prev.height, prev.y + dy)),
                }
              : null
          );
          return;
        }
      }

      if (isTyping) return;

      // Active Selection Enter / Esc / Delete / Nudge
      if (activeSelection) {
        if (e.key === 'Enter') {
          e.preventDefault();
          commitActiveSelection();
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          cancelActiveSelection();
          return;
        }
        if (e.key === 'Delete' || e.key === 'Backspace') {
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
                  modified: true,
                }
              : null
          );
          return;
        }
      }

      // Pending Layer Transform Enter / Esc
      if (pendingLayerTransformIds.length > 0) {
        if (e.key === 'Enter') {
          e.preventDefault();
          commitLayerTransform();
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          cancelLayerTransform();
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
          setActiveModal('canvasPropertiesNew');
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
          handleOpenResizeModal();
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
    pendingLayerTransformIds,
    hasCanvas,
    handleCommitResolutionPreview,
    commitActiveSelection,
    cancelActiveSelection,
    commitLayerTransform,
    cancelLayerTransform,
    handleDeleteSelection,
    handleToggleFullscreen,
    handleOpenFile,
    handleOpenResizeModal,
    handleSave,
    handleUndo,
    handleRedo,
    handleCut,
    handleCopy,
    handlePaste,
    handleSelectAll,
  ]);

  const handleApplyCanvasProperties = (
    newW: number,
    newH: number,
    nextUnit: CanvasUnit,
    nextColorMode: ColorMode,
    nextTransparent: boolean,
    forceNew: boolean
  ) => {
    setActiveModal(null);
    if (forceNew || !hasCanvas) {
      createBlankCanvas(newW, newH, nextUnit, nextColorMode, nextTransparent);
      return;
    }

    if (activeSelection) commitActiveSelection();
    if (pendingLayerTransformIds.length > 0) commitLayerTransform();

    const nextLayers = layers.map((l) => {
      if (l.kind === 'canvas') {
        const c = document.createElement('canvas');
        c.width = newW;
        c.height = newH;
        const ctx = c.getContext('2d')!;
        if (!nextTransparent) {
          ctx.fillStyle = resolveBaseHexColor(color2);
          ctx.fillRect(0, 0, newW, newH);
        }
        ctx.drawImage(l.canvas, 0, 0);
        if (nextColorMode === 'Black and white') {
          const img = ctx.getImageData(0, 0, newW, newH);
          ctx.putImageData(applyColorModeToImageData(img, 'Black and white'), 0, 0);
        }
        return { ...l, canvas: c, width: newW, height: newH };
      }
      if (nextColorMode === 'Black and white') {
        const copy = cloneCanvasElement(l.canvas);
        const ctx = copy.getContext('2d')!;
        const img = ctx.getImageData(0, 0, copy.width, copy.height);
        ctx.putImageData(applyColorModeToImageData(img, 'Black and white'), 0, 0);
        return { ...l, canvas: copy };
      }
      return l;
    });

    setLayers(nextLayers);
    setCanvasWidth(newW);
    setCanvasHeight(newH);
    setUnit(nextUnit);
    setColorMode(nextColorMode);
    setTransparentCanvas(nextTransparent);
    setIsDirty(true);
    pushHistorySnapshot(
      nextLayers,
      newW,
      newH,
      nextColorMode,
      nextTransparent,
      activeLayerId
    );
    setRevision((r) => r + 1);
  };

  const handleCalculatorCreateCanvas = (
    width: number,
    height: number,
    nextTransparent: boolean
  ) => {
    setActiveModal(null);
    if (!hasCanvas) {
      createBlankCanvas(width, height, unit, colorMode, nextTransparent);
      if (!isElectronEnv()) {
        setRecentPictures(
          pushBrowserRecentPicture({
            fileName: `Canvas_${width}x${height}.psd`,
            updatedAt: Date.now(),
          })
        );
      }
      return;
    }
    setPendingCalcSize({ width, height, transparent: nextTransparent });
    setActiveModal('calculatorConflict');
  };

  const selectionBox = activeSelection
    ? {
        x: activeSelection.x,
        y: activeSelection.y,
        width: Math.round(activeSelection.displayWidth),
        height: Math.round(activeSelection.displayHeight),
      }
    : null;

  // Standalone 3-second splash screen rendered BEFORE the editor workspace appears
  if (showSplash) {
    return <SplashScreen theme={theme} onComplete={() => setShowSplash(false)} />;
  }

  return (
    <div
      className="h-screen w-screen flex flex-col overflow-hidden bg-[#CFD6E5] dark:bg-[#12151A] text-[#1E1E1E] dark:text-slate-100"
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.dataTransfer?.files?.length) {
          handleDropFiles(e.dataTransfer.files);
        }
      }}
    >
      <TopRibbon
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        showTextTab={showTextTab}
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
          if (
            activeSelection &&
            (t !== activeTool || (t !== 'pan' && t !== 'magnifier'))
          ) {
            commitActiveSelection();
          }
          if (
            pendingLayerTransformIds.length > 0 &&
            (t !== activeTool || (t !== 'move' && t !== 'pan' && t !== 'magnifier'))
          ) {
            commitLayerTransform();
          }
          if (t !== 'text' && textInputState) {
            if (textInputState.value.trim()) {
              handleCommitTextLayer(
                textInputState.x,
                textInputState.y,
                textInputState.value,
                textInputState.editingLayerId
              );
            }
            setTextInputState(null);
            setEditingTextLayerId(null);
          }

          setActiveTool(t);
          if (t === 'text') {
            setActiveTab('text');
            if (activeLayer?.kind === 'text' && activeLayer.textMeta) {
              if (activeLayer.locked) {
                triggerLockedNotice(
                  `Layer "${activeLayer.name}" is locked — opening a new editable text box instead.`,
                  activeLayer.id
                );
                setEditingTextLayerId(null);
                setTextInputState({
                  x: Math.min(48, Math.round(canvasWidth * 0.1)),
                  y: Math.min(48, Math.round(canvasHeight * 0.1)),
                  value: '',
                });
              } else {
                setEditingTextLayerId(activeLayer.id);
                setTextStyle({
                  fontFamily: activeLayer.textMeta.fontFamily,
                  fontSize: activeLayer.textMeta.fontSize,
                  bold: activeLayer.textMeta.bold,
                  italic: activeLayer.textMeta.italic,
                  underline: activeLayer.textMeta.underline,
                  strikethrough: activeLayer.textMeta.strikethrough,
                  backgroundMode: activeLayer.textMeta.backgroundMode,
                });
                setColor1(activeLayer.textMeta.color1);
                setColor2(activeLayer.textMeta.color2);
                setTextInputState({
                  x: activeLayer.x,
                  y: activeLayer.y,
                  value: activeLayer.textMeta.content,
                  editingLayerId: activeLayer.id,
                });
              }
            } else {
              setEditingTextLayerId(null);
              setTextInputState({
                x: Math.min(48, Math.round(canvasWidth * 0.1)),
                y: Math.min(48, Math.round(canvasHeight * 0.1)),
                value: '',
              });
            }
          } else {
            if (activeTab === 'text') setActiveTab('home');
            if (t === 'move' && hasCanvas) {
              const checkedTargets = layers.filter((l) => l.checked);
              const targets =
                checkedTargets.length > 0
                  ? checkedTargets
                  : activeLayer
                  ? [activeLayer]
                  : [];
              const lockedTarget = targets.find((l) => l.locked);
              if (lockedTarget) {
                triggerLockedNotice(
                  `Layer "${lockedTarget.name}" is locked — unlock it in Layers before moving.`,
                  lockedTarget.id
                );
              }
            }
          }
        }}
        onSelectShape={(shape) => {
          if (activeSelection) commitActiveSelection();
          if (pendingLayerTransformIds.length > 0) commitLayerTransform();
          if (textInputState) {
            if (textInputState.value.trim()) {
              handleCommitTextLayer(
                textInputState.x,
                textInputState.y,
                textInputState.value,
                textInputState.editingLayerId
              );
            }
            setTextInputState(null);
            setEditingTextLayerId(null);
          }
          setSelectedShapeTool(shape);
          setActiveTool(shape);
          if (activeTab === 'text') setActiveTab('home');
        }}
        onSelectAll={handleSelectAll}
        onInvertSelection={handleInvertSelection}
        onDeleteSelection={handleDeleteSelection}
        onToggleTransparentSelection={() => setTransparentSelection((v) => !v)}
        onOpenModal={(m) => {
          if (m === 'resize') handleOpenResizeModal();
          else setActiveModal(m);
        }}
        onCrop={handleCrop}
        onFreeHandRotate={handleEnableFreeHandRotate}
        onRotateRight90={() => rotateByExactAngle(90)}
        onRotateLeft90={() => rotateByExactAngle(-90)}
        onRotate180={() => rotateByExactAngle(180)}
        onFlipVertical={() => flipCanvasOrSelection('vertical')}
        onFlipHorizontal={() => flipCanvasOrSelection('horizontal')}
        penSize={penSize}
        onPenSizeChange={setPenSize}
        tolerance={tolerance}
        onToleranceChange={setTolerance}
        activeBrush={activeBrush}
        onSelectBrush={(b) => {
          if (activeSelection) commitActiveSelection();
          if (pendingLayerTransformIds.length > 0) commitLayerTransform();
          if (textInputState) {
            if (textInputState.value.trim()) {
              handleCommitTextLayer(
                textInputState.x,
                textInputState.y,
                textInputState.value,
                textInputState.editingLayerId
              );
            }
            setTextInputState(null);
            setEditingTextLayerId(null);
          }
          setActiveBrush(b);
          setActiveTool('brush');
          if (activeTab === 'text') setActiveTab('home');
        }}
        activeShapeId={activeShapeId}
        onPickShape={(id) => {
          if (activeSelection) commitActiveSelection();
          if (pendingLayerTransformIds.length > 0) commitLayerTransform();
          if (textInputState) {
            if (textInputState.value.trim()) {
              handleCommitTextLayer(
                textInputState.x,
                textInputState.y,
                textInputState.value,
                textInputState.editingLayerId
              );
            }
            setTextInputState(null);
            setEditingTextLayerId(null);
          }
          setActiveShapeId(id);
          setActiveTool('shape');
          if (activeTab === 'text') setActiveTab('home');
        }}
        outlineStyle={outlineStyle}
        onOutlineStyleChange={setOutlineStyle}
        fillStyle={fillStyle}
        onFillStyleChange={setFillStyle}
        colorMode={colorMode}
        color1={color1}
        color2={color2}
        activeColorSlot={activeColorSlot}
        onActiveColorSlotChange={setActiveColorSlot}
        onPickPaletteColor={(val, forceSlot) => {
          const target = forceSlot ?? activeColorSlot;
          const nextC1 = target === 1 ? val : color1;
          const nextC2 = target === 2 ? val : color2;
          if (target === 1) setColor1(val);
          else setColor2(val);

          if (
            activeTab === 'text' &&
            activeLayer?.kind === 'text' &&
            activeLayer.textMeta &&
            !activeLayer.locked
          ) {
            const nextMeta: TextMeta = {
              ...activeLayer.textMeta,
              ...textStyle,
              color1: nextC1,
              color2: nextC2,
            };
            const rendered = renderTextMetaToCanvas(nextMeta);
            setLayers((prev) =>
              prev.map((l) =>
                l.id === activeLayer.id
                  ? {
                      ...l,
                      canvas: rendered,
                      width: rendered.width,
                      height: rendered.height,
                      textMeta: nextMeta,
                    }
                  : l
              )
            );
            setIsDirty(true);
            setRevision((r) => r + 1);
          }
        }}
        onLoadPictureLayer={handlePasteFromFile}
        layers={layers}
        activeLayerId={activeLayerId}
        revision={revision}
        hasCopiedLayer={Boolean(copiedLayerSnapshot)}
        onSelectLayer={handleSelectLayer}
        onToggleLayerChecked={handleToggleLayerChecked}
        onToggleLayerLock={handleToggleLayerLock}
        onToggleLayerVisible={handleToggleLayerVisible}
        onRenameLayer={handleRenameLayer}
        onChangeLayerBlendMode={handleChangeLayerBlendMode}
        onChangeLayerOpacity={handleChangeLayerOpacity}
        onReorderLayer={handleReorderLayer}
        onNewLayer={handleNewLayer}
        onDeleteLayer={handleDeleteLayer}
        onDuplicateLayer={handleDuplicateLayer}
        onCopyLayer={handleCopyLayer}
        onPasteLayer={handlePasteLayer}
        onMergeSelectedLayers={handleMergeSelectedLayers}
        onMergeVisibleLayers={handleMergeVisibleLayers}
        textStyle={textStyle}
        onChangeTextStyle={handleChangeTextStyle}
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
          onNew={() => setActiveModal('canvasPropertiesNew')}
          onOpen={handleOpenFile}
          onSave={handleSave}
          onExport={handleExport}
          onOpenCanvasProperties={() => setActiveModal('canvasProperties')}
          onOpenResolutionCalculator={() => setActiveModal('resolutionCalculator')}
          onOpenShortcutKeys={() => setActiveModal('shortcutKeys')}
          onOpenRecent={handleOpenRecent}
        />
      )}

      {/* Main Workspace Area */}
      <div className="flex-1 flex flex-col min-h-0 relative">
        {!hasCanvas ? (
          <EmptyWorkspace
            recentPictures={recentPictures}
            onNewCanvas={() => setActiveModal('canvasPropertiesNew')}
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
                layers={layers}
                activeLayerId={activeLayerId}
                canvasWidth={canvasWidth}
                canvasHeight={canvasHeight}
                transparentCanvas={transparentCanvas}
                revision={revision}
                zoom={zoom}
                showGridlines={showGridlines}
                activeTool={activeTool}
                activeBrush={activeBrush}
                activeShapeId={activeShapeId}
                outlineStyle={outlineStyle}
                fillStyle={fillStyle}
                penSize={penSize}
                tolerance={tolerance}
                color1={color1}
                color2={color2}
                activeColorSlot={activeColorSlot}
                transparentSelection={transparentSelection}
                activeSelection={activeSelection}
                pendingLayerTransformIds={pendingLayerTransformIds}
                freeHandRotateActive={freeHandRotateActive}
                resolutionPreview={resolutionPreview}
                textStyle={textStyle}
                textInputState={textInputState}
                onChangeTextInputState={setTextInputState}
                lockedNotice={lockedNotice}
                onShowLockedNotice={(msg) => triggerLockedNotice(msg, activeLayer?.id)}
                onClearLockedNotice={() => {
                  setLockedNotice(null);
                  setLockedTargetLayerId(null);
                }}
                onCursorMove={setCursorPos}
                onScrollChange={(left, top) => setScrollOffset({ left, top })}
                onLayerMutated={handleLayerMutated}
                onEnsureDrawableLayer={handleEnsureDrawableLayer}
                onUnlockActiveLayer={() => {
                  const targetId =
                    lockedTargetLayerId ||
                    (activeLayer?.locked ? activeLayer.id : layers.find((l) => l.locked)?.id);
                  if (targetId) handleToggleLayerLock(targetId);
                }}
                onBeginSelectionBackup={handleBeginSelectionBackup}
                onSetSelection={handleSetSelection}
                onCommitSelection={commitActiveSelection}
                onCancelSelection={cancelActiveSelection}
                onFinalizeSelectionBeforeWand={finalizeSelectionBeforeWand}
                onCreateShapeLayer={handleCreateShapeLayer}
                onStartMoveLayers={(targetIds) => {
                  if (pendingLayerTransformIds.length === 0) {
                    transformBackupRef.current = {
                      layers: layersToSnapshots(layers),
                      isNewPlacement: false,
                    };
                    setPendingLayerTransformIds(targetIds);
                  }
                }}
                onUpdateTransformLayers={(updater, targetIds) => {
                  setLayers((prev) =>
                    prev.map((l) =>
                      targetIds.includes(l.id) && !l.locked ? updater(l) : l
                    )
                  );
                  setRevision((r) => r + 1);
                }}
                onCommitLayerTransform={commitLayerTransform}
                onCancelLayerTransform={cancelLayerTransform}
                onCommitTextLayer={handleCommitTextLayer}
                onStartEditTextLayer={(layer) => {
                  setActiveLayerId(layer.id);
                  setEditingTextLayerId(layer.id);
                  setActiveTool('text');
                  setActiveTab('text');
                  if (layer.textMeta) {
                    setTextStyle({
                      fontFamily: layer.textMeta.fontFamily,
                      fontSize: layer.textMeta.fontSize,
                      bold: layer.textMeta.bold,
                      italic: layer.textMeta.italic,
                      underline: layer.textMeta.underline,
                      strikethrough: layer.textMeta.strikethrough,
                      backgroundMode: layer.textMeta.backgroundMode,
                    });
                    setColor1(layer.textMeta.color1);
                    setColor2(layer.textMeta.color2);
                  }
                }}
                onUpdateResolutionPreview={setResolutionPreview}
                onCommitResolutionPreview={handleCommitResolutionPreview}
                onPickColor={(hex, slot) => {
                  if (slot === 1) setColor1(hex);
                  else setColor2(hex);
                }}
                onSetZoom={setZoom}
                onExitFreeHandRotate={() => setFreeHandRotateActive(false)}
                onDropFiles={handleDropFiles}
              />
            </div>
          </div>
        )}

        {showThumbnail && hasCanvas && (
          <ThumbnailWindow
            layers={layers}
            activeSelection={activeSelection}
            transparentSelection={transparentSelection}
            color2={color2}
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
          onZoomOut={() => setZoom((z) => Math.max(0.25, +(z - 0.25).toFixed(2)))}
        />
      )}

      {/* Modals */}
      {(activeModal === 'canvasProperties' || activeModal === 'canvasPropertiesNew') && (
        <CanvasPropertiesModal
          isNewMode={activeModal === 'canvasPropertiesNew'}
          initialWidth={
            activeModal === 'canvasPropertiesNew'
              ? DEFAULT_WIDTH
              : hasCanvas
              ? canvasWidth
              : DEFAULT_WIDTH
          }
          initialHeight={
            activeModal === 'canvasPropertiesNew'
              ? DEFAULT_HEIGHT
              : hasCanvas
              ? canvasHeight
              : DEFAULT_HEIGHT
          }
          initialUnit={unit}
          initialColorMode={activeModal === 'canvasPropertiesNew' ? 'Color' : colorMode}
          initialTransparent={
            activeModal === 'canvasPropertiesNew' ? true : transparentCanvas
          }
          onApply={(w, h, u, cm, tr) =>
            handleApplyCanvasProperties(
              w,
              h,
              u,
              cm,
              tr,
              activeModal === 'canvasPropertiesNew'
            )
          }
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
            createBlankCanvas(
              pendingCalcSize.width,
              pendingCalcSize.height,
              unit,
              colorMode,
              pendingCalcSize.transparent
            );
            setPendingCalcSize(null);
            setActiveModal(null);
          }}
          onResize={(mode) => {
            applyFullCanvasResize(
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

      {activeModal === 'resize' && hasCanvas && (() => {
        const resolved = resolveResizeTarget();
        return (
          <ResizeModal
            resizeScope={resolved.scope}
            targetLabel={resolved.targetLabel}
            isSelectionResize={resolved.scope === 'selection'}
            currentWidth={resolved.bounds.width}
            currentHeight={resolved.bounds.height}
            onApply={(w, h) => {
              setActiveModal(null);
              applyCanvasOrSelectionResize(w, h, 'stretch');
            }}
            onClose={() => setActiveModal(null)}
          />
        );
      })()}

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

      {pendingImagePlacement && (
        <ImagePlacementModal
          fileName={pendingImagePlacement.fileName}
          dataUrl={pendingImagePlacement.dataUrl}
          nativeWidth={pendingImagePlacement.nativeWidth}
          nativeHeight={pendingImagePlacement.nativeHeight}
          canvasWidth={canvasWidth}
          canvasHeight={canvasHeight}
          onConfirm={handleConfirmImagePlacement}
          onClose={() => setPendingImagePlacement(null)}
        />
      )}
    </div>
  );
}
