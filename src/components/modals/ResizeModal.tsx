import { useState } from 'react';
import { PaintModalShell } from '../PaintModalShell';

interface ResizeModalProps {
  resizeScope?: 'canvas' | 'selection' | 'layer';
  targetLabel?: string;
  isSelectionResize?: boolean;
  currentWidth: number;
  currentHeight: number;
  onApply: (newWidth: number, newHeight: number) => void;
  onClose: () => void;
}

export function ResizeModal({
  resizeScope,
  targetLabel,
  isSelectionResize,
  currentWidth,
  currentHeight,
  onApply,
  onClose,
}: ResizeModalProps) {
  const effectiveScope = resizeScope ?? (isSelectionResize ? 'selection' : 'canvas');
  const [mode, setMode] = useState<'percentage' | 'pixels'>('percentage');
  const [horizPct, setHorizPct] = useState<number>(100);
  const [vertPct, setVertPct] = useState<number>(100);
  const [horizPx, setHorizPx] = useState<number>(currentWidth);
  const [vertPx, setVertPx] = useState<number>(currentHeight);
  const [maintainAspect, setMaintainAspect] = useState<boolean>(true);

  const ratio = currentWidth / Math.max(1, currentHeight);

  const handleHorizChange = (raw: string) => {
    const val = Math.max(1, Math.round(Number(raw) || 1));
    if (mode === 'percentage') {
      setHorizPct(val);
      if (maintainAspect) setVertPct(val);
      setHorizPx(Math.max(1, Math.round((currentWidth * val) / 100)));
      if (maintainAspect) {
        setVertPx(Math.max(1, Math.round((currentHeight * val) / 100)));
      }
    } else {
      setHorizPx(val);
      if (maintainAspect) {
        setVertPx(Math.max(1, Math.round(val / ratio)));
      }
      setHorizPct(Math.max(1, Math.round((val / currentWidth) * 100)));
      if (maintainAspect) {
        setVertPct(Math.max(1, Math.round((val / currentWidth) * 100)));
      }
    }
  };

  const handleVertChange = (raw: string) => {
    const val = Math.max(1, Math.round(Number(raw) || 1));
    if (mode === 'percentage') {
      setVertPct(val);
      if (maintainAspect) setHorizPct(val);
      setVertPx(Math.max(1, Math.round((currentHeight * val) / 100)));
      if (maintainAspect) {
        setHorizPx(Math.max(1, Math.round((currentWidth * val) / 100)));
      }
    } else {
      setVertPx(val);
      if (maintainAspect) {
        setHorizPx(Math.max(1, Math.round(val * ratio)));
      }
      setVertPct(Math.max(1, Math.round((val / currentHeight) * 100)));
      if (maintainAspect) {
        setHorizPct(Math.max(1, Math.round((val / currentHeight) * 100)));
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetW =
      mode === 'percentage'
        ? Math.max(1, Math.round((currentWidth * horizPct) / 100))
        : Math.max(1, horizPx);
    const targetH =
      mode === 'percentage'
        ? Math.max(1, Math.round((currentHeight * vertPct) / 100))
        : Math.max(1, vertPx);
    onApply(Math.min(16384, targetW), Math.min(16384, targetH));
  };

  const modalTitle =
    effectiveScope === 'selection'
      ? 'Resize Selection'
      : effectiveScope === 'layer'
      ? 'Resize Layer'
      : 'Resize Canvas';

  return (
    <PaintModalShell
      title={modalTitle}
      onClose={onClose}
      widthClass="w-[330px]"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {effectiveScope === 'selection' && (
          <div className="px-2.5 py-1.5 bg-[#E5F1FB] dark:bg-[#253549] border border-[#90C2EE] dark:border-[#3B6998] text-[11.5px]">
            Active selection detected ({currentWidth} × {currentHeight}px). Only
            the selected area will be resized.
          </div>
        )}
        {effectiveScope === 'layer' && (
          <div className="px-2.5 py-1.5 bg-[#E5F1FB] dark:bg-[#253549] border border-[#90C2EE] dark:border-[#3B6998] text-[11.5px]">
            Target layer{targetLabel ? ` (${targetLabel})` : ''}: {currentWidth} ×{' '}
            {currentHeight}px. Canvas dimensions will remain unchanged.
          </div>
        )}

        <fieldset className="border border-[#D0D4DC] dark:border-[#3D4552] p-3 space-y-3">
          <legend className="px-1.5 text-[12px] font-medium">Resize</legend>

          <div className="flex items-center gap-4">
            <span className="text-[12px]">By:</span>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="resizeMode"
                checked={mode === 'percentage'}
                onChange={() => setMode('percentage')}
                className="accent-[#1979CA]"
              />
              <span>Percentage</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="resizeMode"
                checked={mode === 'pixels'}
                onChange={() => setMode('pixels')}
                className="accent-[#1979CA]"
              />
              <span>Pixels</span>
            </label>
          </div>

          <div className="grid grid-cols-[36px_74px_1fr] items-center gap-2">
            <span className="inline-flex h-6 border border-[#8E8F8F] dark:border-[#4B5563] items-center justify-center text-[11px] bg-white dark:bg-[#16191F]">
              ↔
            </span>
            <span>Horizontal:</span>
            <input
              type="number"
              min={1}
              max={16384}
              value={mode === 'percentage' ? horizPct : horizPx}
              onChange={(e) => handleHorizChange(e.target.value)}
              className="w-full min-w-0 h-7 px-2 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#16191F] font-mono-tabular"
            />
          </div>

          <div className="grid grid-cols-[36px_74px_1fr] items-center gap-2">
            <span className="inline-flex h-6 border border-[#8E8F8F] dark:border-[#4B5563] items-center justify-center text-[11px] bg-white dark:bg-[#16191F]">
              ↕
            </span>
            <span>Vertical:</span>
            <input
              type="number"
              min={1}
              max={16384}
              value={mode === 'percentage' ? vertPct : vertPx}
              onChange={(e) => handleVertChange(e.target.value)}
              className="w-full min-w-0 h-7 px-2 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#16191F] font-mono-tabular"
            />
          </div>

          <label className="flex items-center gap-2 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={maintainAspect}
              onChange={(e) => setMaintainAspect(e.target.checked)}
              className="accent-[#1979CA]"
            />
            <span>Maintain aspect ratio</span>
          </label>
        </fieldset>

        <div className="flex justify-end gap-2">
          <button
            type="submit"
            className="w-24 h-7 border border-[#0078D7] bg-[#E1E1E1] dark:bg-[#2F3744] hover:bg-[#CCE4F7] dark:hover:bg-[#3A475C] font-medium cursor-pointer"
          >
            OK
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
