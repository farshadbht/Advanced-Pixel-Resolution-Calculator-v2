export type ThemeMode = 'light' | 'dark';

export type RibbonTab = 'home' | 'view';

export type DrawTool =
  | 'pencil'
  | 'fill'
  | 'text'
  | 'eraser'
  | 'eyedropper'
  | 'magnifier';

export type SelectionTool =
  | 'rect'
  | 'freeform'
  | 'polygon'
  | 'wand'
  | 'resolution';

export type ActiveTool = DrawTool | SelectionTool;

export type CanvasUnit = 'Pixels' | 'Inches' | 'Centimeters';
export type ColorMode = 'Color' | 'Black and white';
export type ExportFormat = 'png' | 'jpeg' | 'webp' | 'bmp';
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
  /** Current top-left position on canvas in pixels */
  x: number;
  y: number;
  /** Bounding width and height of the extracted selection buffer */
  width: number;
  height: number;
  /** Original pixel data extracted from canvas (before rotation) */
  imageData: ImageData;
  /** Optional alpha mask (1 = inside selection, 0 = outside) matching width*height */
  mask?: Uint8Array;
  /** Current rotation angle in degrees for Free hand Rotation */
  rotationDeg: number;
  /** Whether transparent selection (omit Color 2 background pixels) is active */
  transparent: boolean;
}

export interface ResolutionPreviewState {
  x: number;
  y: number;
  width: number;
  height: number;
  aspectRatioLabel: string;
}

export interface HistorySnapshot {
  width: number;
  height: number;
  imageData: ImageData;
  colorMode: ColorMode;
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
    dataUrl?: string;
    recent?: RecentPicture[];
  }>;
  readImagePath: (filePath: string) => Promise<{
    found: boolean;
    filePath?: string;
    fileName?: string;
    dataUrl?: string;
    recent?: RecentPicture[];
  }>;
  saveImage: (payload: {
    filePath?: string;
    suggestedName: string;
    dataUrl: string;
    format: ExportFormat;
  }) => Promise<{
    canceled: boolean;
    filePath?: string;
    fileName?: string;
    recent?: RecentPicture[];
  }>;
  exportImage: (payload: {
    suggestedName: string;
    dataUrl: string;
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
