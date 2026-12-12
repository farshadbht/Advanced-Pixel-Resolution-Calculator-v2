import { BrushType, Point } from '../types/editor';
import {
  getPatternScaleFromPenSize,
  resolveBaseHexColor,
  resolveCanvasFillStyle,
} from '../constants/palette';

export interface BrushOption {
  id: BrushType;
  label: string;
}

export const BRUSH_OPTIONS: BrushOption[] = [
  { id: 'standard', label: 'Standard Brush' },
  { id: 'calligraphy1', label: 'Calligraphy Brush 1' },
  { id: 'calligraphy2', label: 'Calligraphy Brush 2' },
  { id: 'airbrush', label: 'Airbrush' },
  { id: 'oil', label: 'Oil Brush' },
  { id: 'crayon', label: 'Crayon' },
  { id: 'marker', label: 'Marker' },
  { id: 'naturalPencil', label: 'Natural Pencil' },
  { id: 'watercolor', label: 'Watercolor Brush' },
];

export function renderBrushStrokeSegment(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  colorOrPattern: string,
  size: number,
  brush: BrushType
): void {
  const patternScale = getPatternScaleFromPenSize(size);
  const fillStyle = resolveCanvasFillStyle(ctx, colorOrPattern, patternScale);
  const baseHex = resolveBaseHexColor(colorOrPattern);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const steps = Math.max(1, Math.ceil(dist));

  ctx.save();

  switch (brush) {
    case 'standard': {
      ctx.strokeStyle = fillStyle;
      ctx.fillStyle = fillStyle;
      ctx.lineWidth = size;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(from.x + 0.5, from.y + 0.5);
      ctx.lineTo(to.x + 0.5, to.y + 0.5);
      ctx.stroke();
      break;
    }

    case 'calligraphy1':
    case 'calligraphy2': {
      const angle = brush === 'calligraphy1' ? -Math.PI / 4 : Math.PI / 4;
      const half = Math.max(2, size * 0.75);
      const ox = Math.cos(angle) * half;
      const oy = Math.sin(angle) * half;
      ctx.fillStyle = fillStyle;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const cx = from.x + dx * t;
        const cy = from.y + dy * t;
        ctx.beginPath();
        ctx.moveTo(cx - ox, cy - oy);
        ctx.lineTo(cx + ox, cy + oy);
        ctx.lineTo(cx + ox + 1.5, cy + oy + 1.5);
        ctx.lineTo(cx - ox + 1.5, cy - oy + 1.5);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'airbrush': {
      const radius = Math.max(4, size * 1.8);
      const particles = Math.max(12, Math.round(size * 3.2));
      ctx.fillStyle = fillStyle;
      for (let i = 0; i <= steps; i += Math.max(1, Math.floor(size / 2))) {
        const t = i / steps;
        const cx = from.x + dx * t;
        const cy = from.y + dy * t;
        for (let p = 0; p < particles; p++) {
          const theta = Math.random() * Math.PI * 2;
          const r = Math.random() * Math.random() * radius;
          const px = cx + Math.cos(theta) * r;
          const py = cy + Math.sin(theta) * r;
          ctx.globalAlpha = 0.28 + Math.random() * 0.4;
          ctx.fillRect(px, py, 1.3, 1.3);
        }
      }
      break;
    }

    case 'oil': {
      const bristles = Math.max(5, Math.round(size * 0.9));
      ctx.strokeStyle = fillStyle;
      ctx.lineCap = 'round';
      for (let b = 0; b < bristles; b++) {
        const offset = (b / Math.max(1, bristles - 1) - 0.5) * size;
        ctx.globalAlpha = 0.25 + (b % 3) * 0.14;
        ctx.lineWidth = Math.max(1.2, size / bristles + 0.8);
        ctx.beginPath();
        ctx.moveTo(from.x + offset, from.y + offset * 0.6);
        ctx.lineTo(to.x + offset, to.y + offset * 0.6);
        ctx.stroke();
      }
      break;
    }

    case 'crayon': {
      const r = Math.max(2, size * 0.6);
      ctx.fillStyle = fillStyle;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const cx = from.x + dx * t;
        const cy = from.y + dy * t;
        const grains = Math.max(8, Math.round(size * 2));
        for (let g = 0; g < grains; g++) {
          const gx = cx + (Math.random() - 0.5) * r * 2;
          const gy = cy + (Math.random() - 0.5) * r * 2;
          if (Math.hypot(gx - cx, gy - cy) <= r) {
            ctx.globalAlpha = 0.35 + Math.random() * 0.5;
            ctx.fillRect(gx, gy, 1.5, 1.5);
          }
        }
      }
      break;
    }

    case 'marker': {
      ctx.strokeStyle = fillStyle;
      ctx.lineWidth = Math.max(3, size * 1.4);
      ctx.lineCap = 'square';
      ctx.lineJoin = 'bevel';
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.moveTo(from.x + 0.5, from.y + 0.5);
      ctx.lineTo(to.x + 0.5, to.y + 0.5);
      ctx.stroke();
      break;
    }

    case 'naturalPencil': {
      ctx.fillStyle = fillStyle;
      const r = Math.max(1, size * 0.42);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const cx = from.x + dx * t;
        const cy = from.y + dy * t;
        for (let g = 0; g < Math.max(4, Math.round(size * 1.4)); g++) {
          const gx = cx + (Math.random() - 0.5) * r * 2;
          const gy = cy + (Math.random() - 0.5) * r * 2;
          ctx.globalAlpha = 0.3 + Math.random() * 0.45;
          ctx.fillRect(gx, gy, 1, 1);
        }
      }
      break;
    }

    case 'watercolor': {
      const radius = Math.max(4, size * 1.35);
      for (let i = 0; i <= steps; i += Math.max(1, Math.floor(size * 0.4))) {
        const t = i / steps;
        const cx = from.x + dx * t;
        const cy = from.y + dy * t;
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        grad.addColorStop(0, `${baseHex}33`);
        grad.addColorStop(0.7, `${baseHex}1A`);
        grad.addColorStop(1, `${baseHex}00`);
        ctx.fillStyle = colorOrPattern.startsWith('pattern:') ? fillStyle : grad;
        if (colorOrPattern.startsWith('pattern:')) ctx.globalAlpha = 0.12;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
  }

  ctx.restore();
}
