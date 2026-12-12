import { useState } from 'react';
import { PaintModalShell } from '../PaintModalShell';
import { ImagePlacementMode } from '../../types/editor';

interface ImagePlacementModalProps {
  fileName: string;
  dataUrl: string;
  nativeWidth: number;
  nativeHeight: number;
  canvasWidth: number;
  canvasHeight: number;
  onConfirm: (mode: ImagePlacementMode) => void;
  onClose: () => void;
}

export function computePlacementBounds(
  mode: ImagePlacementMode,
  nativeWidth: number,
  nativeHeight: number,
  canvasWidth: number,
  canvasHeight: number
): { x: number; y: number; width: number; height: number } {
  const nw = Math.max(1, nativeWidth);
  const nh = Math.max(1, nativeHeight);
  const cw = Math.max(1, canvasWidth);
  const ch = Math.max(1, canvasHeight);

  if (mode === 'original') {
    return {
      x: Math.round((cw - nw) / 2),
      y: Math.round((ch - nh) / 2),
      width: nw,
      height: nh,
    };
  }
  if (mode === 'fit') {
    const scale = Math.min(cw / nw, ch / nh);
    const width = Math.max(1, Math.round(nw * scale));
    const height = Math.max(1, Math.round(nh * scale));
    return {
      x: Math.round((cw - width) / 2),
      y: Math.round((ch - height) / 2),
      width,
      height,
    };
  }
  if (mode === 'fill') {
    const scale = Math.max(cw / nw, ch / nh);
    const width = Math.max(1, Math.round(nw * scale));
    const height = Math.max(1, Math.round(nh * scale));
    return {
      x: Math.round((cw - width) / 2),
      y: Math.round((ch - height) / 2),
      width,
      height,
    };
  }
  return { x: 0, y: 0, width: cw, height: ch };
}

export function ImagePlacementModal({
  fileName,
  dataUrl,
  nativeWidth,
  nativeHeight,
  canvasWidth,
  canvasHeight,
  onConfirm,
  onClose,
}: ImagePlacementModalProps) {
  const [mode, setMode] = useState<ImagePlacementMode>('fit');

  const bounds = computePlacementBounds(
    mode,
    nativeWidth,
    nativeHeight,
    canvasWidth,
    canvasHeight
  );

  // Compute miniature preview frame size preserving canvas aspect ratio
  const previewMaxW = 168;
  const previewMaxH = 128;
  const previewScale = Math.min(
    previewMaxW / Math.max(1, canvasWidth),
    previewMaxH / Math.max(1, canvasHeight)
  );
  const frameW = Math.max(24, Math.round(canvasWidth * previewScale));
  const frameH = Math.max(24, Math.round(canvasHeight * previewScale));

  const options: {
    id: ImagePlacementMode;
    label: string;
    desc: string;
    dims: { width: number; height: number };
  }[] = [
    {
      id: 'original',
      label: 'Original size',
      desc: '1:1 native pixel dimensions centered on canvas',
      dims: computePlacementBounds('original', nativeWidth, nativeHeight, canvasWidth, canvasHeight),
    },
    {
      id: 'fit',
      label: 'Fit to canvas',
      desc: 'Scale proportionally so the full image fits inside',
      dims: computePlacementBounds('fit', nativeWidth, nativeHeight, canvasWidth, canvasHeight),
    },
    {
      id: 'fill',
      label: 'Fill canvas',
      desc: 'Scale proportionally to cover the entire canvas',
      dims: computePlacementBounds('fill', nativeWidth, nativeHeight, canvasWidth, canvasHeight),
    },
    {
      id: 'stretch',
      label: 'Stretch to canvas',
      desc: 'Stretch image to exact canvas width and height',
      dims: computePlacementBounds('stretch', nativeWidth, nativeHeight, canvasWidth, canvasHeight),
    },
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(mode);
  };

  return (
    <PaintModalShell
      title="Load Image Placement"
      onClose={onClose}
      widthClass="w-[480px]"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start gap-3 p-2.5 border border-[#D0D4DC] dark:border-[#3D4552] bg-white dark:bg-[#191D24]">
          <div className="shrink-0 flex flex-col items-center gap-1">
            <div
              className="relative overflow-hidden border border-[#8E8F8F] dark:border-[#4B5563] checkerboard-bg"
              style={{ width: `${frameW}px`, height: `${frameH}px` }}
            >
              <img
                src={dataUrl}
                alt={fileName}
                style={{
                  position: 'absolute',
                  left: `${bounds.x * previewScale}px`,
                  top: `${bounds.y * previewScale}px`,
                  width: `${bounds.width * previewScale}px`,
                  height: `${bounds.height * previewScale}px`,
                  maxWidth: 'none',
                  maxHeight: 'none',
                }}
              />
            </div>
            <span className="text-[10.5px] font-mono-tabular text-[#555] dark:text-slate-400">
              Canvas {canvasWidth} × {canvasHeight}px
            </span>
          </div>

          <div className="flex-1 min-w-0 space-y-1.5 text-[12px]">
            <div className="font-semibold truncate" title={fileName}>
              {fileName}
            </div>
            <div className="text-[11.5px] text-[#555] dark:text-slate-300 font-mono-tabular">
              Native size: {nativeWidth} × {nativeHeight} px
            </div>
            <div className="text-[11.5px] text-[#1979CA] dark:text-blue-400 font-mono-tabular font-medium">
              Placed size: {bounds.width} × {bounds.height} px
            </div>
            <div className="text-[11px] text-[#666] dark:text-slate-400 pt-1 leading-snug">
              Inserts onto a new independent layer above the active layer. Press Enter to place or Esc to cancel.
            </div>
          </div>
        </div>

        <fieldset className="border border-[#D0D4DC] dark:border-[#3D4552] p-2.5 space-y-1.5">
          <legend className="px-1.5 text-[12px] font-medium">
            Placement Mode
          </legend>

          {options.map((opt) => (
            <label
              key={opt.id}
              className={`flex items-start gap-2.5 p-2 border cursor-pointer transition-colors ${
                mode === opt.id
                  ? 'bg-[#CCE4F7] dark:bg-[#25374D] border-[#6BA8DE] dark:border-[#4F83CC]'
                  : 'bg-white/60 dark:bg-[#191D24] border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#2A313D]'
              }`}
            >
              <input
                type="radio"
                name="imagePlacementMode"
                checked={mode === opt.id}
                onChange={() => setMode(opt.id)}
                className="mt-0.5 accent-[#1979CA]"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[12px]">{opt.label}</span>
                  <span className="text-[11px] font-mono-tabular text-[#555] dark:text-slate-300">
                    {opt.dims.width} × {opt.dims.height}
                  </span>
                </div>
                <div className="text-[11px] text-[#666] dark:text-slate-400">
                  {opt.desc}
                </div>
              </div>
            </label>
          ))}
        </fieldset>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="submit"
            autoFocus
            className="w-28 h-7 border border-[#0078D7] bg-[#E1E1E1] dark:bg-[#2F3744] hover:bg-[#CCE4F7] dark:hover:bg-[#3A475C] font-medium cursor-pointer"
          >
            Place Layer
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-24 h-7 border border-[#ADADAD] dark:border-[#4B5563] bg-[#E1E1E1] dark:bg-[#2A303B] hover:bg-[#E5E5E5] dark:hover:bg-[#363E4B] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </form>
    </PaintModalShell>
  );
}
