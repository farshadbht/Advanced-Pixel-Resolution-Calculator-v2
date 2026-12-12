import { BlendMode, readPsd, writePsdUint8Array, Layer as PsdLayer } from 'ag-psd';
import {
  BlendMode as EditorBlendMode,
  ColorMode,
  EditorLayer,
  TextMeta,
} from '../types/editor';

/**
 * Traces the true pixel boundary edges of a binary selection mask into an SVG path string
 * so Magic Wand, Polygon, and Free-form selections render marching ants along the actual contour.
 */
export function traceMaskContourSvgPath(
  mask: Uint8Array,
  width: number,
  height: number,
  zoom: number
): string {
  const parts: string[] = [];
  const isSet = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    return mask[y * width + x] === 1;
  };

  // Emit horizontal boundary runs
  for (let y = 0; y <= height; y++) {
    let runStart: number | null = null;
    let runDir = 0; // 1 = top edge of pixel, -1 = bottom edge of pixel
    for (let x = 0; x <= width; x++) {
      const above = isSet(x, y - 1);
      const below = isSet(x, y);
      const dir = !above && below ? 1 : above && !below ? -1 : 0;

      if (dir !== runDir) {
        if (runStart !== null && runDir !== 0) {
          parts.push(`M${(runStart * zoom).toFixed(1)} ${(y * zoom).toFixed(1)} H${(x * zoom).toFixed(1)}`);
        }
        runStart = dir !== 0 ? x : null;
        runDir = dir;
      }
    }
  }

  // Emit vertical boundary runs
  for (let x = 0; x <= width; x++) {
    let runStart: number | null = null;
    let runDir = 0;
    for (let y = 0; y <= height; y++) {
      const left = isSet(x - 1, y);
      const right = isSet(x, y);
      const dir = !left && right ? 1 : left && !right ? -1 : 0;

      if (dir !== runDir) {
        if (runStart !== null && runDir !== 0) {
          parts.push(`M${(x * zoom).toFixed(1)} ${(runStart * zoom).toFixed(1)} V${(y * zoom).toFixed(1)}`);
        }
        runStart = dir !== 0 ? y : null;
        runDir = dir;
      }
    }
  }

  return parts.join(' ');
}

const VALID_PSD_BLENDS: EditorBlendMode[] = [
  'normal',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'difference',
  'exclusion',
];

function toPsdBlendMode(mode: EditorBlendMode): BlendMode {
  return mode as BlendMode;
}

function fromPsdBlendMode(mode?: string): EditorBlendMode {
  if (mode && (VALID_PSD_BLENDS as string[]).includes(mode)) {
    return mode as EditorBlendMode;
  }
  return 'normal';
}

export function renderTextMetaToCanvas(meta: TextMeta, minW = 120, minH = 40): HTMLCanvasElement {
  const tmp = document.createElement('canvas');
  const ctx = tmp.getContext('2d')!;
  const stylePrefix = `${meta.italic ? 'italic ' : ''}${meta.bold ? 'bold ' : ''}`;
  const fontDecl = `${stylePrefix}${meta.fontSize}px "${meta.fontFamily}", sans-serif`;
  ctx.font = fontDecl;

  const lines = (meta.content || ' ').split('\n');
  let maxLineW = minW;
  for (const line of lines) {
    const m = ctx.measureText(line || ' ');
    if (m.width + 16 > maxLineW) maxLineW = Math.ceil(m.width + 16);
  }
  const lineH = Math.ceil(meta.fontSize * 1.25);
  const totalH = Math.max(minH, lines.length * lineH + 12);

  tmp.width = Math.max(16, maxLineW);
  tmp.height = Math.max(16, totalH);

  const dctx = tmp.getContext('2d')!;
  if (meta.backgroundMode === 'opaque') {
    dctx.fillStyle = meta.color2.startsWith('pattern:') ? '#FFFFFF' : meta.color2;
    dctx.fillRect(0, 0, tmp.width, tmp.height);
  }

  dctx.font = fontDecl;
  dctx.fillStyle = meta.color1.startsWith('pattern:') ? '#000000' : meta.color1;
  dctx.textBaseline = 'top';

  lines.forEach((line, idx) => {
    const ty = 6 + idx * lineH;
    dctx.fillText(line, 8, ty);
    const w = dctx.measureText(line).width;
    if (meta.underline && w > 0) {
      dctx.fillRect(8, ty + meta.fontSize * 1.02, w, Math.max(1, Math.round(meta.fontSize / 16)));
    }
    if (meta.strikethrough && w > 0) {
      dctx.fillRect(8, ty + meta.fontSize * 0.55, w, Math.max(1, Math.round(meta.fontSize / 16)));
    }
  });

  return tmp;
}

export function compositeLayersToCanvas(
  width: number,
  height: number,
  layers: EditorLayer[],
  flattenOpaqueBg?: string
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  if (flattenOpaqueBg) {
    ctx.fillStyle = flattenOpaqueBg;
    ctx.fillRect(0, 0, width, height);
  }

  for (const layer of layers) {
    if (!layer.visible) continue;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
    ctx.globalCompositeOperation =
      layer.blendMode === 'normal'
        ? 'source-over'
        : (layer.blendMode as GlobalCompositeOperation);

    const cx = layer.x + layer.width / 2;
    const cy = layer.y + layer.height / 2;
    ctx.translate(cx, cy);
    ctx.rotate((layer.rotationDeg * Math.PI) / 180);
    ctx.drawImage(
      layer.canvas,
      -layer.width / 2,
      -layer.height / 2,
      layer.width,
      layer.height
    );
    ctx.restore();
  }

  return out;
}

export function bakeLayerToWorkingBuffer(layer: EditorLayer): EditorLayer {
  if (
    layer.kind !== 'image' &&
    layer.kind !== 'shape' &&
    layer.kind !== 'raster'
  ) {
    return layer;
  }

  const targetW = Math.max(1, Math.round(layer.width));
  const targetH = Math.max(1, Math.round(layer.height));
  const degWrapped = ((layer.rotationDeg % 360) + 360) % 360;
  const isZeroRot = degWrapped < 0.001 || degWrapped > 359.999;

  if (
    isZeroRot &&
    targetW === layer.canvas.width &&
    targetH === layer.canvas.height
  ) {
    return {
      ...layer,
      x: Math.round(layer.x),
      y: Math.round(layer.y),
      width: targetW,
      height: targetH,
      rotationDeg: 0,
    };
  }

  if (isZeroRot) {
    const c = document.createElement('canvas');
    c.width = targetW;
    c.height = targetH;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(layer.canvas, 0, 0, targetW, targetH);
    return {
      ...layer,
      canvas: c,
      x: Math.round(layer.x),
      y: Math.round(layer.y),
      width: targetW,
      height: targetH,
      rotationDeg: 0,
    };
  }

  const rad = (layer.rotationDeg * Math.PI) / 180;
  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));
  const bw = Math.max(1, Math.ceil(targetW * absCos + targetH * absSin));
  const bh = Math.max(1, Math.ceil(targetW * absSin + targetH * absCos));

  const c = document.createElement('canvas');
  c.width = bw;
  c.height = bh;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.translate(bw / 2, bh / 2);
  ctx.rotate(rad);
  ctx.drawImage(layer.canvas, -targetW / 2, -targetH / 2, targetW, targetH);

  const cx = layer.x + layer.width / 2;
  const cy = layer.y + layer.height / 2;
  return {
    ...layer,
    canvas: c,
    x: Math.round(cx - bw / 2),
    y: Math.round(cy - bh / 2),
    width: bw,
    height: bh,
    rotationDeg: 0,
  };
}

function bakeLayerTransformedCanvas(layer: EditorLayer): {
  canvas: HTMLCanvasElement;
  left: number;
  top: number;
} {
  if (
    layer.rotationDeg === 0 &&
    layer.width === layer.canvas.width &&
    layer.height === layer.canvas.height
  ) {
    return { canvas: layer.canvas, left: Math.round(layer.x), top: Math.round(layer.y) };
  }

  const rad = (layer.rotationDeg * Math.PI) / 180;
  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));
  const bw = Math.max(1, Math.ceil(layer.width * absCos + layer.height * absSin));
  const bh = Math.max(1, Math.ceil(layer.width * absSin + layer.height * absCos));

  const c = document.createElement('canvas');
  c.width = bw;
  c.height = bh;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.translate(bw / 2, bh / 2);
  ctx.rotate(rad);
  ctx.drawImage(layer.canvas, -layer.width / 2, -layer.height / 2, layer.width, layer.height);

  const cx = layer.x + layer.width / 2;
  const cy = layer.y + layer.height / 2;
  return {
    canvas: c,
    left: Math.round(cx - bw / 2),
    top: Math.round(cy - bh / 2),
  };
}

export function serializeProjectToPsdUint8Array(
  width: number,
  height: number,
  layers: EditorLayer[]
): Uint8Array {
  const composite = compositeLayersToCanvas(width, height, layers);

  const children: PsdLayer[] = layers.map((layer) => {
    const baked = bakeLayerTransformedCanvas(layer);
    const psdLayer: PsdLayer = {
      name: layer.name,
      left: baked.left,
      top: baked.top,
      right: baked.left + baked.canvas.width,
      bottom: baked.top + baked.canvas.height,
      opacity: layer.opacity,
      blendMode: toPsdBlendMode(layer.blendMode),
      hidden: !layer.visible,
      protected: layer.locked
        ? { position: true, transparency: false, composite: false }
        : undefined,
      canvas: baked.canvas,
    };

    if (layer.kind === 'text' && layer.textMeta) {
      psdLayer.text = {
        text: layer.textMeta.content,
        transform: [1, 0, 0, 1, layer.x, layer.y + layer.textMeta.fontSize],
        style: {
          font: { name: layer.textMeta.fontFamily },
          fontSize: layer.textMeta.fontSize,
          fauxBold: layer.textMeta.bold,
          fauxItalic: layer.textMeta.italic,
          underline: layer.textMeta.underline,
          strikethrough: layer.textMeta.strikethrough,
          fillColor: {
            r: parseInt(layer.textMeta.color1.slice(1, 3) || '00', 16),
            g: parseInt(layer.textMeta.color1.slice(3, 5) || '00', 16),
            b: parseInt(layer.textMeta.color1.slice(5, 7) || '00', 16),
          },
        },
      };
    }

    return psdLayer;
  });

  return writePsdUint8Array({
    width,
    height,
    channels: 4,
    bitsPerChannel: 8,
    canvas: composite,
    children,
  });
}

export function parsePsdBufferToProject(arrayBuffer: ArrayBuffer): {
  width: number;
  height: number;
  layers: EditorLayer[];
  colorMode: ColorMode;
  transparentCanvas: boolean;
} {
  const psd = readPsd(arrayBuffer, { useImageData: true });
  const width = Math.max(1, psd.width || 600);
  const height = Math.max(1, psd.height || 800);

  const hydrated: EditorLayer[] = [];

  const flattenOrExtractChildren = (nodes: PsdLayer[]) => {
    for (const node of nodes) {
      if (node.children && node.children.length > 0) {
        flattenOrExtractChildren(node.children);
        continue;
      }

      const lw = Math.max(
        1,
        node.imageData?.width ||
          node.canvas?.width ||
          ((node.right ?? 0) - (node.left ?? 0)) ||
          width
      );
      const lh = Math.max(
        1,
        node.imageData?.height ||
          node.canvas?.height ||
          ((node.bottom ?? 0) - (node.top ?? 0)) ||
          height
      );

      const c = document.createElement('canvas');
      c.width = lw;
      c.height = lh;
      const ctx = c.getContext('2d')!;
      if (node.imageData) {
        ctx.putImageData(
          new ImageData(
            new Uint8ClampedArray(node.imageData.data),
            node.imageData.width,
            node.imageData.height
          ),
          0,
          0
        );
      } else if (node.canvas) {
        ctx.drawImage(node.canvas, 0, 0);
      }

      const isText = Boolean(node.text?.text !== undefined);
      let textMeta: TextMeta | undefined;
      if (isText && node.text) {
        const fc = node.text.style?.fillColor as
          | { r?: number; g?: number; b?: number }
          | undefined;
        const hex = fc
          ? `#${[fc.r ?? 0, fc.g ?? 0, fc.b ?? 0]
              .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
              .join('')}`
          : '#000000';
        textMeta = {
          content: node.text.text || '',
          fontFamily: node.text.style?.font?.name || 'Calibri',
          fontSize: Math.max(8, Math.round(node.text.style?.fontSize || 24)),
          bold: Boolean(node.text.style?.fauxBold),
          italic: Boolean(node.text.style?.fauxItalic),
          underline: Boolean(node.text.style?.underline),
          strikethrough: Boolean(node.text.style?.strikethrough),
          backgroundMode: 'transparent',
          color1: hex,
          color2: '#FFFFFF',
        };
      }

      const isBaseCanvas = hydrated.length === 0 && (node.name === 'Canvas' || node.name === 'Background');

      hydrated.push({
        id: `layer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: node.name || `Layer ${hydrated.length + 1}`,
        kind: isBaseCanvas ? 'canvas' : isText ? 'text' : 'raster',
        canvas: c,
        x: node.left ?? 0,
        y: node.top ?? 0,
        width: lw,
        height: lh,
        rotationDeg: 0,
        opacity: node.opacity ?? 1,
        blendMode: fromPsdBlendMode(node.blendMode),
        visible: !node.hidden,
        locked: Boolean(
          node.protected?.position ||
            node.protected?.composite ||
            (isBaseCanvas && node.protected !== undefined)
        ),
        checked: false,
        textMeta,
      });
    }
  };

  if (psd.children && psd.children.length > 0) {
    flattenOrExtractChildren(psd.children);
  }

  if (hydrated.length === 0) {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const ctx = c.getContext('2d')!;
    if (psd.imageData) {
      ctx.putImageData(
        new ImageData(
          new Uint8ClampedArray(psd.imageData.data),
          psd.imageData.width,
          psd.imageData.height
        ),
        0,
        0
      );
    } else if (psd.canvas) {
      ctx.drawImage(psd.canvas, 0, 0);
    }
    hydrated.push({
      id: `layer-${Date.now()}-base`,
      name: 'Canvas',
      kind: 'canvas',
      canvas: c,
      x: 0,
      y: 0,
      width,
      height,
      rotationDeg: 0,
      opacity: 1,
      blendMode: 'normal',
      visible: true,
      locked: true,
      checked: false,
    });
  }

  return {
    width,
    height,
    layers: hydrated,
    colorMode: 'Color',
    transparentCanvas: true,
  };
}
