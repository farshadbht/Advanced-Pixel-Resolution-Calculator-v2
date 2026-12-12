export type ThemeMode = 'light' | 'dark';

export type RibbonTab = 'home' | 'view' | 'text';

export type DrawTool =
  | 'pan'
  | 'move'
  | 'pencil'
  | 'brush'
  | 'fill'
  | 'text'
  | 'eraser'
  | 'eyedropper'
  | 'magnifier'
  | 'shape';

export type SelectionTool =
  | 'rect'
  | 'freeform'
  | 'polygon'
  | 'wand'
  | 'resolution';

export type ActiveTool = DrawTool | SelectionTool;

export type ImagePlacementMode = 'original' | 'fit' | 'fill' | 'stretch';

export type BrushType =
  | 'standard'
  | 'calligraphy1'
  | 'calligraphy2'
  | 'airbrush'
  | 'oil'
  | 'crayon'
  | 'marker'
  | 'naturalPencil'
  | 'watercolor';

export type TextureStyle =
  | 'none'
  | 'solid'
  | 'crayon'
  | 'marker'
  | 'oil'
  | 'naturalPencil'
  | 'watercolor';

export type BlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'difference'
  | 'exclusion';

export type LayerKind = 'canvas' | 'raster' | 'image' | 'shape' | 'text';

export interface TextMeta {
  content: string;
  fontFamily: string;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
  backgroundMode: 'opaque' | 'transparent';
  color1: string;
  color2: string;
}

export interface ShapeMeta {
  shapeId: string;
  outlineStyle: TextureStyle;
  fillStyle: TextureStyle;
  strokeWidth: number;
  color1: string;
  color2: string;
}

export interface EditorLayer {
  id: string;
  name: string;
  kind: LayerKind;
  canvas: HTMLCanvasElement;
  x: number;
  y: number;
  width: number;
  height: number;
  rotationDeg: number;
  opacity: number; // 0 to 1
  blendMode: BlendMode;
  visible: boolean;
  locked: boolean;
  checked: boolean;
  textMeta?: TextMeta;
  shapeMeta?: ShapeMeta;
}

export type CanvasUnit = 'Pixels' | 'Inches' | 'Centimeters';
export type ColorMode = 'Color' | 'Black and white';
export type ExportFormat = 'psd' | 'png' | 'jpeg' | 'webp' | 'bmp';
export type ResizeFitMode = 'fit' | 'stretch' | 'fill';

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ActiveSelection {
  id: number;
  layerId: string;
  /** Current top-left position on canvas in pixels */
  x: number;
  y: number;
  /** Original bounding width and height of the extracted selection buffer */
  width: number;
  height: number;
  /** Current target width/height when interactively resized */
  displayWidth: number;
  displayHeight: number;
  /** Original pixel data extracted from layer (before rotation/scale) */
  imageData: ImageData;
  /** Optional alpha mask (1 = inside selection, 0 = outside) matching width*height */
  mask?: Uint8Array;
  /** Precomputed SVG path string for true contour marching ants */
  contourPath?: string;
  /** Current rotation angle in degrees */
  rotationDeg: number;
  /** Whether transparent selection (omit Color 2 background pixels) is active */
  transparent: boolean;
  /** True when the floating selection was moved, resized, rotated, flipped, pasted, or inverted */
  modified?: boolean;
}

export interface ResolutionPreviewState {
  x: number;
  y: number;
  width: number;
  height: number;
  aspectRatioLabel: string;
}

export interface LayerSnapshot {
  id: string;
  name: string;
  kind: LayerKind;
  x: number;
  y: number;
  width: number;
  height: number;
  rotationDeg: number;
  opacity: number;
  blendMode: BlendMode;
  visible: boolean;
  locked: boolean;
  checked: boolean;
  imageData: ImageData;
  textMeta?: TextMeta;
  shapeMeta?: ShapeMeta;
}

export interface HistorySnapshot {
  width: number;
  height: number;
  colorMode: ColorMode;
  transparentCanvas: boolean;
  activeLayerId: string;
  layers: LayerSnapshot[];
}

export interface RecentPicture {
  fileName: string;
  filePath?: string;
  dataUrl?: string;
  updatedAt: number;
}

export type ActiveModal =
  | null
  | 'canvasProperties'
  | 'canvasPropertiesNew'
  | 'resolutionCalculator'
  | 'resize'
  | 'selectByResolution'
  | 'rotateByDegree'
  | 'shortcutKeys'
  | 'editColors'
  | 'calculatorConflict';

export interface CalculatorResult {
  width: number;
  height: number;
  actualPixels: number;
  actualMp: number;
  targetMp: number;
  divisor: number;
  requestedRatioLabel: string;
  actualRatioDecimal: number;
  simplifiedRatioLabel: string;
  diffMp: number;
  diffPercent: number;
}

export interface DesktopBridge {
  isElectron?: boolean;
  openImage: () => Promise<{
    canceled: boolean;
    filePath?: string;
    fileName?: string;
    isPsd?: boolean;
    base64Data?: string;
    dataUrl?: string;
    recent?: RecentPicture[];
  }>;
  readImagePath: (filePath: string) => Promise<{
    found: boolean;
    filePath?: string;
    fileName?: string;
    isPsd?: boolean;
    base64Data?: string;
    dataUrl?: string;
    recent?: RecentPicture[];
  }>;
  saveImage: (payload: {
    filePath?: string;
    suggestedName: string;
    dataUrl?: string;
    base64Data?: string;
    format: ExportFormat;
  }) => Promise<{
    canceled: boolean;
    filePath?: string;
    fileName?: string;
    recent?: RecentPicture[];
  }>;
  exportImage: (payload: {
    suggestedName: string;
    dataUrl?: string;
    base64Data?: string;
    format: ExportFormat;
  }) => Promise<{
    canceled: boolean;
    filePath?: string;
    fileName?: string;
  }>;
  getRecentFiles: () => Promise<RecentPicture[]>;
  toggleFullscreen: () => Promise<boolean>;
  isFullscreen: () => Promise<boolean>;
}

declare global {
  interface Window {
    desktopBridge?: DesktopBridge;
  }
}
