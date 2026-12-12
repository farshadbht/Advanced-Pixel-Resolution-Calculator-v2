import { CalculatorResult } from '../types/editor';

export interface ResolutionPreset {
  label: string;
  width: number;
  height: number;
}

export const ASPECT_RATIO_OPTIONS = [
  '1:1',
  '4:3',
  '3:2',
  '5:4',
  '16:10',
  '16:9',
  '21:9',
  '9:16',
  '2:3',
  '3:4',
  'Custom',
  'Comfy Ui',
] as const;

export const CALCULATOR_ASPECT_RATIOS = [
  '1:1',
  '4:3',
  '3:2',
  '5:4',
  '16:10',
  '16:9',
  '21:9',
  '9:16',
  '2:3',
  '3:4',
  'Custom',
] as const;

export const DIVISOR_OPTIONS = [4, 8, 16, 32, 64] as const;

export const RESOLUTION_PRESETS_BY_ASPECT: Record<string, ResolutionPreset[]> = {
  '1:1': [
    { label: '512 x 512', width: 512, height: 512 },
    { label: '768 x 768', width: 768, height: 768 },
    { label: '1024 x 1024', width: 1024, height: 1024 },
    { label: '1080 x 1080', width: 1080, height: 1080 },
    { label: '2048 x 2048', width: 2048, height: 2048 },
  ],
  '4:3': [
    { label: '640 x 480', width: 640, height: 480 },
    { label: '800 x 600', width: 800, height: 600 },
    { label: '1024 x 768', width: 1024, height: 768 },
    { label: '1280 x 960', width: 1280, height: 960 },
    { label: '1600 x 1200', width: 1600, height: 1200 },
  ],
  '3:2': [
    { label: '720 x 480', width: 720, height: 480 },
    { label: '1080 x 720', width: 1080, height: 720 },
    { label: '1200 x 800', width: 1200, height: 800 },
    { label: '1500 x 1000', width: 1500, height: 1000 },
    { label: '2160 x 1440', width: 2160, height: 1440 },
  ],
  '5:4': [
    { label: '640 x 512', width: 640, height: 512 },
    { label: '1000 x 800', width: 1000, height: 800 },
    { label: '1280 x 1024', width: 1280, height: 1024 },
    { label: '1600 x 1280', width: 1600, height: 1280 },
  ],
  '16:10': [
    { label: '1280 x 800', width: 1280, height: 800 },
    { label: '1440 x 900', width: 1440, height: 900 },
    { label: '1680 x 1050', width: 1680, height: 1050 },
    { label: '1920 x 1200', width: 1920, height: 1200 },
    { label: '2560 x 1600', width: 2560, height: 1600 },
  ],
  '16:9': [
    { label: '1280 x 720', width: 1280, height: 720 },
    { label: '1600 x 900', width: 1600, height: 900 },
    { label: '1920 x 1080', width: 1920, height: 1080 },
    { label: '2560 x 1440', width: 2560, height: 1440 },
    { label: '3840 x 2160', width: 3840, height: 2160 },
  ],
  '21:9': [
    { label: '1680 x 720', width: 1680, height: 720 },
    { label: '2560 x 1080', width: 2560, height: 1080 },
    { label: '3440 x 1440', width: 3440, height: 1440 },
    { label: '5120 x 2160', width: 5120, height: 2160 },
  ],
  '9:16': [
    { label: '720 x 1280', width: 720, height: 1280 },
    { label: '900 x 1600', width: 900, height: 1600 },
    { label: '1080 x 1920', width: 1080, height: 1920 },
    { label: '1440 x 2560', width: 1440, height: 2560 },
    { label: '2160 x 3840', width: 2160, height: 3840 },
  ],
  '2:3': [
    { label: '480 x 720', width: 480, height: 720 },
    { label: '720 x 1080', width: 720, height: 1080 },
    { label: '800 x 1200', width: 800, height: 1200 },
    { label: '1000 x 1500', width: 1000, height: 1500 },
    { label: '1440 x 2160', width: 1440, height: 2160 },
  ],
  '3:4': [
    { label: '480 x 640', width: 480, height: 640 },
    { label: '600 x 800', width: 600, height: 800 },
    { label: '768 x 1024', width: 768, height: 1024 },
    { label: '960 x 1280', width: 960, height: 1280 },
    { label: '1200 x 1600', width: 1200, height: 1600 },
  ],
  Custom: [
    { label: '800 x 600', width: 800, height: 600 },
    { label: '1024 x 768', width: 1024, height: 768 },
    { label: '1920 x 1080', width: 1920, height: 1080 },
  ],
  'Comfy Ui': [
    { label: '1024 x 1024 (1:1)', width: 1024, height: 1024 },
    { label: '1152 x 896 (9:7)', width: 1152, height: 896 },
    { label: '896 x 1152 (7:9)', width: 896, height: 1152 },
    { label: '1216 x 832 (19:13)', width: 1216, height: 832 },
    { label: '832 x 1216 (13:19)', width: 832, height: 1216 },
    { label: '1344 x 768 (7:4)', width: 1344, height: 768 },
    { label: '768 x 1344 (4:7)', width: 768, height: 1344 },
    { label: '1536 x 640 (12:5)', width: 1536, height: 640 },
    { label: '640 x 1536 (5:12)', width: 640, height: 1536 },
  ],
};

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function parseAspectRatioString(ratioStr: string): { w: number; h: number } | null {
  const cleaned = ratioStr.trim();
  const match = /^(\d+(?:\.\d+)?)\s*[:/xX]\s*(\d+(?:\.\d+)?)$/.exec(cleaned);
  if (match) {
    const w = parseFloat(match[1]);
    const h = parseFloat(match[2]);
    if (w > 0 && h > 0) return { w, h };
  }
  const single = parseFloat(cleaned);
  if (!Number.isNaN(single) && single > 0) {
    return { w: single, h: 1 };
  }
  return null;
}

export function calculateOptimalResolution(
  targetMpInput: number,
  aspectRatioOption: string,
  divisor: number,
  customRatioInput: string
): CalculatorResult {
  const parsedMp = Number(targetMpInput);
  const targetMp = Number.isFinite(parsedMp) && parsedMp > 0 ? parsedMp : 1;
  const safeDivisor = Math.max(1, Math.round(divisor || 64));

  const parsed =
    aspectRatioOption === 'Custom'
      ? parseAspectRatioString(customRatioInput) || { w: 5, h: 4 }
      : parseAspectRatioString(aspectRatioOption) || { w: 16, h: 9 };

  const requestedRatioLabel =
    aspectRatioOption === 'Custom'
      ? `${parsed.w}:${parsed.h}`
      : aspectRatioOption;

  const targetRatio = parsed.w / parsed.h;
  const targetPixels = targetMp * 1_000_000;

  const idealW = Math.sqrt(targetPixels * targetRatio);
  const idealH = Math.sqrt(targetPixels / targetRatio);

  const baseKW = Math.max(1, Math.round(idealW / safeDivisor));
  const baseKH = Math.max(1, Math.round(idealH / safeDivisor));

  let bestW = baseKW * safeDivisor;
  let bestH = baseKH * safeDivisor;
  let bestPixelDiff = Number.POSITIVE_INFINITY;
  let bestRatioDiff = Number.POSITIVE_INFINITY;

  const considerCandidate = (w: number, h: number) => {
    const pixelDiff = Math.abs(w * h - targetPixels);
    const ratioDiff = Math.abs(w / h - targetRatio);
    if (
      pixelDiff < bestPixelDiff - 1e-6 ||
      (Math.abs(pixelDiff - bestPixelDiff) <= 1e-6 && ratioDiff < bestRatioDiff)
    ) {
      bestPixelDiff = pixelDiff;
      bestRatioDiff = ratioDiff;
      bestW = w;
      bestH = h;
    }
  };

  const searchRadius = 25;
  for (let dw = -searchRadius; dw <= searchRadius; dw++) {
    const kw = baseKW + dw;
    if (kw < 1) continue;
    const w = kw * safeDivisor;
    const kh = Math.max(1, Math.round(w / targetRatio / safeDivisor));
    considerCandidate(w, kh * safeDivisor);
  }

  for (let dh = -searchRadius; dh <= searchRadius; dh++) {
    const kh = baseKH + dh;
    if (kh < 1) continue;
    const h = kh * safeDivisor;
    const kw = Math.max(1, Math.round((h * targetRatio) / safeDivisor));
    considerCandidate(kw * safeDivisor, h);
  }

  const actualPixels = bestW * bestH;
  const actualMp = actualPixels / 1_000_000;
  const diffMp = actualMp - targetMp;
  const diffPercent = (diffMp / targetMp) * 100;
  const factor = gcd(bestW, bestH);
  const simplifiedRatioLabel = `${bestW / factor}:${bestH / factor}`;

  return {
    width: bestW,
    height: bestH,
    actualPixels,
    actualMp,
    targetMp,
    divisor: safeDivisor,
    requestedRatioLabel,
    actualRatioDecimal: bestW / bestH,
    simplifiedRatioLabel,
    diffMp,
    diffPercent,
  };
}

const DPI = 96;
export function pxToUnit(px: number, unit: 'Pixels' | 'Inches' | 'Centimeters'): string {
  if (unit === 'Pixels') return String(Math.round(px));
  if (unit === 'Inches') return (px / DPI).toFixed(2);
  return ((px / DPI) * 2.54).toFixed(2);
}

export function unitToPx(value: number, unit: 'Pixels' | 'Inches' | 'Centimeters'): number {
  if (unit === 'Pixels') return Math.max(1, Math.round(value));
  if (unit === 'Inches') return Math.max(1, Math.round(value * DPI));
  return Math.max(1, Math.round((value / 2.54) * DPI));
}
