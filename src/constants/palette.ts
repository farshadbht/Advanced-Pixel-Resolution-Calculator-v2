// Classic 3x10 MS Paint color swatch grid (30 swatches)
export const CLASSIC_PAINT_PALETTE: string[] = [
  // Row 1: Primary & dark tones
  '#000000', '#7F7F7F', '#880015', '#ED1C24', '#FF7F27',
  '#FFF200', '#22B14C', '#00A2E8', '#3F48CC', '#A349A4',
  // Row 2: Light & pastel tones
  '#FFFFFF', '#C3C3C3', '#B97A57', '#FFAEC9', '#FFC90E',
  '#EFE4B0', '#B5E61D', '#99D9EA', '#7092BE', '#C8BFE7',
  // Row 3: Extended studio tones
  '#2F3640', '#57606F', '#B33939', '#FF5252', '#FF9F1A',
  '#FFD32A', '#05C46B', '#0FBCF9', '#3C40C6', '#8E44AD',
];

export interface BwPatternDef {
  id: string;
  label: string;
  /** 8x8 monochrome bitmap rows (1 = black, 0 = white) */
  rows: number[][];
}

// Classic Microsoft Paint Black & White dithered halftone / pattern swatches
export const BW_PATTERN_SWATCHES: BwPatternDef[] = [
  {
    id: 'pattern:solid-black',
    label: 'Solid Black',
    rows: Array.from({ length: 8 }, () => [1, 1, 1, 1, 1, 1, 1, 1]),
  },
  {
    id: 'pattern:dense-87',
    label: '87% Halftone',
    rows: [
      [1, 1, 1, 1, 1, 1, 1, 0],
      [1, 1, 1, 1, 1, 1, 1, 1],
      [1, 1, 1, 0, 1, 1, 1, 1],
      [1, 1, 1, 1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1, 1, 1, 0],
      [1, 1, 1, 1, 1, 1, 1, 1],
      [1, 1, 1, 0, 1, 1, 1, 1],
      [1, 1, 1, 1, 1, 1, 1, 1],
    ],
  },
  {
    id: 'pattern:dense-75',
    label: '75% Halftone',
    rows: [
      [1, 1, 1, 0, 1, 1, 1, 0],
      [1, 1, 1, 1, 1, 1, 1, 1],
      [1, 0, 1, 1, 1, 0, 1, 1],
      [1, 1, 1, 1, 1, 1, 1, 1],
      [1, 1, 1, 0, 1, 1, 1, 0],
      [1, 1, 1, 1, 1, 1, 1, 1],
      [1, 0, 1, 1, 1, 0, 1, 1],
      [1, 1, 1, 1, 1, 1, 1, 1],
    ],
  },
  {
    id: 'pattern:checker-50',
    label: '50% Checkerboard',
    rows: [
      [1, 0, 1, 0, 1, 0, 1, 0],
      [0, 1, 0, 1, 0, 1, 0, 1],
      [1, 0, 1, 0, 1, 0, 1, 0],
      [0, 1, 0, 1, 0, 1, 0, 1],
      [1, 0, 1, 0, 1, 0, 1, 0],
      [0, 1, 0, 1, 0, 1, 0, 1],
      [1, 0, 1, 0, 1, 0, 1, 0],
      [0, 1, 0, 1, 0, 1, 0, 1],
    ],
  },
  {
    id: 'pattern:light-37',
    label: '37% Dither',
    rows: [
      [1, 0, 1, 0, 1, 0, 1, 0],
      [0, 0, 0, 1, 0, 0, 0, 1],
      [1, 0, 1, 0, 1, 0, 1, 0],
      [0, 1, 0, 0, 0, 1, 0, 0],
      [1, 0, 1, 0, 1, 0, 1, 0],
      [0, 0, 0, 1, 0, 0, 0, 1],
      [1, 0, 1, 0, 1, 0, 1, 0],
      [0, 1, 0, 0, 0, 1, 0, 0],
    ],
  },
  {
    id: 'pattern:light-25',
    label: '25% Halftone',
    rows: [
      [1, 0, 0, 0, 1, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 1, 0, 0, 0, 1, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [1, 0, 0, 0, 1, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 1, 0, 0, 0, 1, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
    ],
  },
  {
    id: 'pattern:light-12',
    label: '12% Sparse Dots',
    rows: [
      [1, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 1, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
    ],
  },
  {
    id: 'pattern:diag-right',
    label: 'Diagonal Hatch /',
    rows: [
      [0, 0, 0, 1, 0, 0, 0, 1],
      [0, 0, 1, 0, 0, 0, 1, 0],
      [0, 1, 0, 0, 0, 1, 0, 0],
      [1, 0, 0, 0, 1, 0, 0, 0],
      [0, 0, 0, 1, 0, 0, 0, 1],
      [0, 0, 1, 0, 0, 0, 1, 0],
      [0, 1, 0, 0, 0, 1, 0, 0],
      [1, 0, 0, 0, 1, 0, 0, 0],
    ],
  },
  {
    id: 'pattern:diag-left',
    label: 'Diagonal Hatch \\',
    rows: [
      [1, 0, 0, 0, 1, 0, 0, 0],
      [0, 1, 0, 0, 0, 1, 0, 0],
      [0, 0, 1, 0, 0, 0, 1, 0],
      [0, 0, 0, 1, 0, 0, 0, 1],
      [1, 0, 0, 0, 1, 0, 0, 0],
      [0, 1, 0, 0, 0, 1, 0, 0],
      [0, 0, 1, 0, 0, 0, 1, 0],
      [0, 0, 0, 1, 0, 0, 0, 1],
    ],
  },
  {
    id: 'pattern:crosshatch',
    label: 'Crosshatch',
    rows: [
      [1, 0, 0, 0, 1, 0, 0, 0],
      [0, 1, 0, 1, 0, 1, 0, 1],
      [0, 0, 1, 0, 0, 0, 1, 0],
      [0, 1, 0, 1, 0, 1, 0, 1],
      [1, 0, 0, 0, 1, 0, 0, 0],
      [0, 1, 0, 1, 0, 1, 0, 1],
      [0, 0, 1, 0, 0, 0, 1, 0],
      [0, 1, 0, 1, 0, 1, 0, 1],
    ],
  },
  // Row 2
  {
    id: 'pattern:solid-white',
    label: 'Solid White',
    rows: Array.from({ length: 8 }, () => [0, 0, 0, 0, 0, 0, 0, 0]),
  },
  {
    id: 'pattern:horiz-dense',
    label: 'Horizontal Lines',
    rows: [
      [1, 1, 1, 1, 1, 1, 1, 1],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [1, 1, 1, 1, 1, 1, 1, 1],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [1, 1, 1, 1, 1, 1, 1, 1],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [1, 1, 1, 1, 1, 1, 1, 1],
      [0, 0, 0, 0, 0, 0, 0, 0],
    ],
  },
  {
    id: 'pattern:vert-dense',
    label: 'Vertical Lines',
    rows: Array.from({ length: 8 }, () => [1, 0, 1, 0, 1, 0, 1, 0]),
  },
  {
    id: 'pattern:horiz-wide',
    label: 'Wide Horizontal',
    rows: [
      [1, 1, 1, 1, 1, 1, 1, 1],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [1, 1, 1, 1, 1, 1, 1, 1],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
    ],
  },
  {
    id: 'pattern:vert-wide',
    label: 'Wide Vertical',
    rows: Array.from({ length: 8 }, () => [1, 0, 0, 0, 1, 0, 0, 0]),
  },
  {
    id: 'pattern:grid',
    label: 'Square Grid',
    rows: [
      [1, 1, 1, 1, 1, 1, 1, 1],
      [1, 0, 0, 0, 1, 0, 0, 0],
      [1, 0, 0, 0, 1, 0, 0, 0],
      [1, 0, 0, 0, 1, 0, 0, 0],
      [1, 1, 1, 1, 1, 1, 1, 1],
      [1, 0, 0, 0, 1, 0, 0, 0],
      [1, 0, 0, 0, 1, 0, 0, 0],
      [1, 0, 0, 0, 1, 0, 0, 0],
    ],
  },
  {
    id: 'pattern:bricks',
    label: 'Brick Pattern',
    rows: [
      [1, 1, 1, 1, 1, 1, 1, 1],
      [1, 0, 0, 0, 0, 0, 0, 0],
      [1, 0, 0, 0, 0, 0, 0, 0],
      [1, 0, 0, 0, 0, 0, 0, 0],
      [1, 1, 1, 1, 1, 1, 1, 1],
      [0, 0, 0, 0, 1, 0, 0, 0],
      [0, 0, 0, 0, 1, 0, 0, 0],
      [0, 0, 0, 0, 1, 0, 0, 0],
    ],
  },
  {
    id: 'pattern:weave',
    label: 'Basket Weave',
    rows: [
      [1, 1, 0, 0, 1, 1, 0, 0],
      [1, 1, 0, 0, 1, 1, 0, 0],
      [0, 0, 1, 1, 0, 0, 1, 1],
      [0, 0, 1, 1, 0, 0, 1, 1],
      [1, 1, 0, 0, 1, 1, 0, 0],
      [1, 1, 0, 0, 1, 1, 0, 0],
      [0, 0, 1, 1, 0, 0, 1, 1],
      [0, 0, 1, 1, 0, 0, 1, 1],
    ],
  },
  {
    id: 'pattern:zig-zag',
    label: 'Zig-Zag',
    rows: [
      [1, 0, 0, 0, 0, 0, 0, 1],
      [0, 1, 0, 0, 0, 0, 1, 0],
      [0, 0, 1, 0, 0, 1, 0, 0],
      [0, 0, 0, 1, 1, 0, 0, 0],
      [1, 0, 0, 0, 0, 0, 0, 1],
      [0, 1, 0, 0, 0, 0, 1, 0],
      [0, 0, 1, 0, 0, 1, 0, 0],
      [0, 0, 0, 1, 1, 0, 0, 0],
    ],
  },
  {
    id: 'pattern:diamond',
    label: 'Diamond Dots',
    rows: [
      [0, 0, 0, 1, 0, 0, 0, 0],
      [0, 0, 1, 0, 1, 0, 0, 0],
      [0, 1, 0, 0, 0, 1, 0, 0],
      [1, 0, 0, 0, 0, 0, 1, 0],
      [0, 1, 0, 0, 0, 1, 0, 0],
      [0, 0, 1, 0, 1, 0, 0, 0],
      [0, 0, 0, 1, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0],
    ],
  },
];

const patternDataUrlCache = new Map<string, string>();
const patternCanvasCache = new Map<string, HTMLCanvasElement>();

export function getPatternScaleFromPenSize(penSize: number): number {
  return Math.max(1, Math.min(8, Math.round((penSize || 1) / 2)));
}

export function getBwPatternCanvas(patternId: string, scale = 1): HTMLCanvasElement {
  const safeScale = Math.max(1, Math.min(8, Math.round(scale)));
  const cacheKey = `${patternId}@${safeScale}`;
  const cached = patternCanvasCache.get(cacheKey);
  if (cached) return cached;

  const def =
    BW_PATTERN_SWATCHES.find((p) => p.id === patternId) ||
    BW_PATTERN_SWATCHES[0];

  const c = document.createElement('canvas');
  c.width = 8 * safeScale;
  c.height = 8 * safeScale;
  const ctx = c.getContext('2d')!;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      ctx.fillStyle = def.rows[y][x] === 1 ? '#000000' : '#FFFFFF';
      ctx.fillRect(x * safeScale, y * safeScale, safeScale, safeScale);
    }
  }
  patternCanvasCache.set(cacheKey, c);
  return c;
}

export function getBwPatternCssBackground(value: string, scale = 1): string {
  if (!value.startsWith('pattern:')) return value;
  const safeScale = Math.max(1, Math.min(8, Math.round(scale)));
  const cacheKey = `${value}@${safeScale}`;
  const cached = patternDataUrlCache.get(cacheKey);
  if (cached) return `url(${cached})`;
  const c = getBwPatternCanvas(value, safeScale);
  const url = c.toDataURL();
  patternDataUrlCache.set(cacheKey, url);
  return `url(${url})`;
}

export function resolveCanvasFillStyle(
  ctx: CanvasRenderingContext2D,
  colorOrPattern: string,
  scale = 1
): string | CanvasPattern {
  if (colorOrPattern.startsWith('pattern:')) {
    const pCanvas = getBwPatternCanvas(colorOrPattern, scale);
    return ctx.createPattern(pCanvas, 'repeat') || '#000000';
  }
  return colorOrPattern;
}

export function resolveBaseHexColor(colorOrPattern: string): string {
  if (!colorOrPattern.startsWith('pattern:')) return colorOrPattern;
  if (colorOrPattern === 'pattern:solid-white') return '#FFFFFF';
  return '#000000';
}

export interface ShortcutEntry {
  keys: string;
  action: string;
  category: string;
}

export const SHORTCUT_KEYS_LIST: ShortcutEntry[] = [
  { keys: 'Ctrl + N', action: 'New canvas (opens Canvas Properties)', category: 'File' },
  { keys: 'Ctrl + O', action: 'Open .psd project or image file', category: 'File' },
  { keys: 'Ctrl + S', action: 'Save multi-layer .psd or image file', category: 'File' },
  { keys: 'Ctrl + E', action: 'Open Canvas Properties', category: 'File' },
  { keys: 'Ctrl + Z', action: 'Undo the last action', category: 'Editing' },
  { keys: 'Ctrl + Y', action: 'Redo the previously undone action', category: 'Editing' },
  { keys: 'Ctrl + X', action: 'Cut the active selection', category: 'Clipboard' },
  { keys: 'Ctrl + C', action: 'Copy the active selection', category: 'Clipboard' },
  { keys: 'Ctrl + V', action: 'Paste from clipboard', category: 'Clipboard' },
  { keys: 'Ctrl + A', action: 'Select the active unlocked layer bounds', category: 'Selection' },
  { keys: 'Delete', action: 'Delete active selection (transparent on alpha canvas)', category: 'Selection' },
  { keys: 'Enter', action: 'Commit selection, transform, shape, text, or preview', category: 'Transforms' },
  { keys: 'Esc', action: 'Cancel preview, active transform, or close menu', category: 'Transforms' },
  { keys: 'Shift + Drag', action: 'Lock aspect ratio on resize / 1° fine rotation', category: 'Transforms' },
  { keys: 'Arrow Keys', action: 'Nudge Select by Resolution box or selection by 1px', category: 'Transforms' },
  { keys: 'Ctrl + W', action: 'Open Resize modal (selection-aware)', category: 'Image' },
  { keys: 'Ctrl + R', action: 'Toggle Rulers', category: 'View' },
  { keys: 'Ctrl + G', action: 'Toggle Gridlines', category: 'View' },
  { keys: 'F11', action: 'Toggle Full screen mode', category: 'View' },
];
