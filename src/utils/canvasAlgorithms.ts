import { ColorMode, Point, ResizeFitMode } from '../types/editor';
import { getBwPatternCanvas, resolveBaseHexColor } from '../constants/palette';

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = resolveBaseHexColor(hex).replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full || '000000', 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function colorsMatch(
  data: Uint8ClampedArray,
  idx: number,
  sr: number,
  sg: number,
  sb: number,
  sa: number,
  tolerance: number
): boolean {
  const dr = Math.abs(data[idx] - sr);
  const dg = Math.abs(data[idx + 1] - sg);
  const db = Math.abs(data[idx + 2] - sb);
  const da = Math.abs(data[idx + 3] - sa);
  return dr <= tolerance && dg <= tolerance && db <= tolerance && da <= tolerance;
}

export function floodFillImageData(
  imageData: ImageData,
  startX: number,
  startY: number,
  fillHex: string,
  tolerance: number,
  patternScale = 1
): boolean {
  const { width, height, data } = imageData;
  const x0 = Math.floor(startX);
  const y0 = Math.floor(startY);
  if (x0 < 0 || y0 < 0 || x0 >= width || y0 >= height) return false;

  const safeScale = Math.max(1, Math.min(8, Math.round(patternScale)));
  const tileSize = 8 * safeScale;
  const isPattern = fillHex.startsWith('pattern:');
  const patternData = isPattern
    ? getBwPatternCanvas(fillHex, safeScale)
        .getContext('2d')!
        .getImageData(0, 0, tileSize, tileSize).data
    : null;

  const { r: fr, g: fg, b: fb } = hexToRgb(fillHex);
  const fa = 255;

  const startIdx = (y0 * width + x0) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const sa = data[startIdx + 3];

  if (!isPattern && sr === fr && sg === fg && sb === fb && sa === fa) return false;

  const visited = new Uint8Array(width * height);
  const stack = new Int32Array(width * height);
  let sp = 0;
  stack[sp++] = y0 * width + x0;
  visited[y0 * width + x0] = 1;

  while (sp > 0) {
    const pos = stack[--sp];
    const px = pos % width;
    const py = (pos - px) / width;
    const idx = pos * 4;

    if (patternData) {
      const pidx = ((py % tileSize) * tileSize + (px % tileSize)) * 4;
      data[idx] = patternData[pidx];
      data[idx + 1] = patternData[pidx + 1];
      data[idx + 2] = patternData[pidx + 2];
      data[idx + 3] = 255;
    } else {
      data[idx] = fr;
      data[idx + 1] = fg;
      data[idx + 2] = fb;
      data[idx + 3] = fa;
    }

    if (px > 0) {
      const left = pos - 1;
      if (!visited[left] && colorsMatch(data, left * 4, sr, sg, sb, sa, tolerance)) {
        visited[left] = 1;
        stack[sp++] = left;
      }
    }
    if (px < width - 1) {
      const right = pos + 1;
      if (!visited[right] && colorsMatch(data, right * 4, sr, sg, sb, sa, tolerance)) {
        visited[right] = 1;
        stack[sp++] = right;
      }
    }
    if (py > 0) {
      const up = pos - width;
      if (!visited[up] && colorsMatch(data, up * 4, sr, sg, sb, sa, tolerance)) {
        visited[up] = 1;
        stack[sp++] = up;
      }
    }
    if (py < height - 1) {
      const down = pos + width;
      if (!visited[down] && colorsMatch(data, down * 4, sr, sg, sb, sa, tolerance)) {
        visited[down] = 1;
        stack[sp++] = down;
      }
    }
  }

  return true;
}

export function magicWandMask(
  imageData: ImageData,
  startX: number,
  startY: number,
  tolerance: number
): { x: number; y: number; width: number; height: number; mask: Uint8Array } | null {
  const { width, height, data } = imageData;
  const x0 = Math.floor(startX);
  const y0 = Math.floor(startY);
  if (x0 < 0 || y0 < 0 || x0 >= width || y0 >= height) return null;

  const startIdx = (y0 * width + x0) * 4;
  const sr = data[startIdx];
  const sg = data[startIdx + 1];
  const sb = data[startIdx + 2];
  const sa = data[startIdx + 3];

  const visited = new Uint8Array(width * height);
  const stack = new Int32Array(width * height);
  let sp = 0;
  stack[sp++] = y0 * width + x0;
  visited[y0 * width + x0] = 1;

  let minX = x0;
  let maxX = x0;
  let minY = y0;
  let maxY = y0;

  while (sp > 0) {
    const pos = stack[--sp];
    const px = pos % width;
    const py = (pos - px) / width;

    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;

    if (px > 0) {
      const left = pos - 1;
      if (!visited[left] && colorsMatch(data, left * 4, sr, sg, sb, sa, tolerance)) {
        visited[left] = 1;
        stack[sp++] = left;
      }
    }
    if (px < width - 1) {
      const right = pos + 1;
      if (!visited[right] && colorsMatch(data, right * 4, sr, sg, sb, sa, tolerance)) {
        visited[right] = 1;
        stack[sp++] = right;
      }
    }
    if (py > 0) {
      const up = pos - width;
      if (!visited[up] && colorsMatch(data, up * 4, sr, sg, sb, sa, tolerance)) {
        visited[up] = 1;
        stack[sp++] = up;
      }
    }
    if (py < height - 1) {
      const down = pos + width;
      if (!visited[down] && colorsMatch(data, down * 4, sr, sg, sb, sa, tolerance)) {
        visited[down] = 1;
        stack[sp++] = down;
      }
    }
  }

  const boxW = maxX - minX + 1;
  const boxH = maxY - minY + 1;
  const mask = new Uint8Array(boxW * boxH);

  for (let y = 0; y < boxH; y++) {
    for (let x = 0; x < boxW; x++) {
      mask[y * boxW + x] = visited[(minY + y) * width + (minX + x)];
    }
  }

  return { x: minX, y: minY, width: boxW, height: boxH, mask };
}

export function polygonPointsToMask(
  points: Point[],
  canvasWidth: number,
  canvasHeight: number
): { x: number; y: number; width: number; height: number; mask: Uint8Array } | null {
  if (points.length < 3) return null;

  let minX = canvasWidth;
  let minY = canvasHeight;
  let maxX = 0;
  let maxY = 0;

  for (const pt of points) {
    const cx = Math.max(0, Math.min(canvasWidth - 1, Math.round(pt.x)));
    const cy = Math.max(0, Math.min(canvasHeight - 1, Math.round(pt.y)));
    if (cx < minX) minX = cx;
    if (cx > maxX) maxX = cx;
    if (cy < minY) minY = cy;
    if (cy > maxY) maxY = cy;
  }

  const boxW = Math.max(1, maxX - minX + 1);
  const boxH = Math.max(1, maxY - minY + 1);

  const off = document.createElement('canvas');
  off.width = boxW;
  off.height = boxH;
  const ctx = off.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(points[0].x - minX, points[0].y - minY);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x - minX, points[i].y - minY);
  }
  ctx.closePath();
  ctx.fill();

  const img = ctx.getImageData(0, 0, boxW, boxH).data;
  const mask = new Uint8Array(boxW * boxH);
  let hasAny = false;
  for (let i = 0; i < boxW * boxH; i++) {
    if (img[i * 4 + 3] > 128) {
      mask[i] = 1;
      hasAny = true;
    }
  }

  if (!hasAny) return null;
  return { x: minX, y: minY, width: boxW, height: boxH, mask };
}

export function applyColorModeToImageData(imageData: ImageData, mode: ColorMode): ImageData {
  if (mode === 'Color') return imageData;
  const copy = new ImageData(new Uint8ClampedArray(imageData.data), imageData.width, imageData.height);
  const d = copy.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    const bw = lum >= 128 ? 255 : 0;
    d[i] = bw;
    d[i + 1] = bw;
    d[i + 2] = bw;
  }
  return copy;
}

export function resizeCanvasContent(
  sourceCanvas: HTMLCanvasElement,
  targetW: number,
  targetH: number,
  mode: ResizeFitMode,
  bgColor: string | null
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = targetW;
  out.height = targetH;
  const ctx = out.getContext('2d')!;
  if (bgColor) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, targetW, targetH);
  }

  const srcW = sourceCanvas.width;
  const srcH = sourceCanvas.height;

  if (mode === 'stretch') {
    ctx.drawImage(sourceCanvas, 0, 0, targetW, targetH);
    return out;
  }

  const scale =
    mode === 'fit'
      ? Math.min(targetW / srcW, targetH / srcH)
      : Math.max(targetW / srcW, targetH / srcH);

  const drawW = Math.round(srcW * scale);
  const drawH = Math.round(srcH * scale);
  const dx = Math.round((targetW - drawW) / 2);
  const dy = Math.round((targetH - drawH) / 2);

  ctx.drawImage(sourceCanvas, dx, dy, drawW, drawH);
  return out;
}

export function resampleSelectionData(
  imageData: ImageData,
  targetW: number,
  targetH: number,
  mask?: Uint8Array
): { imageData: ImageData; mask?: Uint8Array } {
  const safeW = Math.max(1, Math.round(targetW));
  const safeH = Math.max(1, Math.round(targetH));

  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = imageData.width;
  srcCanvas.height = imageData.height;
  srcCanvas.getContext('2d')!.putImageData(imageData, 0, 0);

  const dstCanvas = document.createElement('canvas');
  dstCanvas.width = safeW;
  dstCanvas.height = safeH;
  const dctx = dstCanvas.getContext('2d')!;
  dctx.drawImage(srcCanvas, 0, 0, safeW, safeH);
  const resizedImg = dctx.getImageData(0, 0, safeW, safeH);

  let resizedMask: Uint8Array | undefined;
  if (mask) {
    resizedMask = new Uint8Array(safeW * safeH);
    for (let y = 0; y < safeH; y++) {
      const sy = Math.min(imageData.height - 1, Math.floor((y * imageData.height) / safeH));
      for (let x = 0; x < safeW; x++) {
        const sx = Math.min(imageData.width - 1, Math.floor((x * imageData.width) / safeW));
        resizedMask[y * safeW + x] = mask[sy * imageData.width + sx];
      }
    }
  }

  return { imageData: resizedImg, mask: resizedMask };
}

/**
 * Pure TypeScript 24-bit uncompressed Windows BMP encoder so Export > BMP
 * works reliably in both browser preview and Electron desktop mode.
 */
export function canvasToBmpDataUrl(canvas: HTMLCanvasElement): string {
  const width = canvas.width;
  const height = canvas.height;
  const ctx = canvas.getContext('2d')!;
  const rgba = ctx.getImageData(0, 0, width, height).data;

  const rowStride = Math.floor((width * 3 + 3) / 4) * 4;
  const pixelArraySize = rowStride * height;
  const fileSize = 54 + pixelArraySize;
  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);

  // BITMAPFILEHEADER
  view.setUint8(0, 0x42); // 'B'
  view.setUint8(1, 0x4d); // 'M'
  view.setUint32(2, fileSize, true);
  view.setUint32(6, 0, true);
  view.setUint32(10, 54, true);

  // BITMAPINFOHEADER
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true); // positive = bottom-up
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(30, 0, true); // BI_RGB
  view.setUint32(34, pixelArraySize, true);
  view.setInt32(38, 2835, true);
  view.setInt32(42, 2835, true);
  view.setUint32(46, 0, true);
  view.setUint32(50, 0, true);

  const bytes = new Uint8Array(buffer);
  for (let y = 0; y < height; y++) {
    const srcY = height - 1 - y;
    const dstRowStart = 54 + y * rowStride;
    for (let x = 0; x < width; x++) {
      const srcIdx = (srcY * width + x) * 4;
      const dstIdx = dstRowStart + x * 3;
      const alpha = rgba[srcIdx + 3] / 255;
      // Composite against white if semi-transparent
      const r = Math.round(rgba[srcIdx] * alpha + 255 * (1 - alpha));
      const g = Math.round(rgba[srcIdx + 1] * alpha + 255 * (1 - alpha));
      const b = Math.round(rgba[srcIdx + 2] * alpha + 255 * (1 - alpha));
      bytes[dstIdx] = b;
      bytes[dstIdx + 1] = g;
      bytes[dstIdx + 2] = r;
    }
  }

  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return `data:image/bmp;base64,${btoa(binary)}`;
}

export function encodeCanvasToFormat(
  sourceCanvas: HTMLCanvasElement,
  format: 'png' | 'jpeg' | 'webp' | 'bmp'
): string {
  if (format === 'bmp') {
    return canvasToBmpDataUrl(sourceCanvas);
  }
  if (format === 'jpeg') {
    // Composite on white background for JPEG
    const tmp = document.createElement('canvas');
    tmp.width = sourceCanvas.width;
    tmp.height = sourceCanvas.height;
    const ctx = tmp.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, tmp.width, tmp.height);
    ctx.drawImage(sourceCanvas, 0, 0);
    return tmp.toDataURL('image/jpeg', 0.94);
  }
  if (format === 'webp') {
    return sourceCanvas.toDataURL('image/webp', 0.94);
  }
  return sourceCanvas.toDataURL('image/png');
}
