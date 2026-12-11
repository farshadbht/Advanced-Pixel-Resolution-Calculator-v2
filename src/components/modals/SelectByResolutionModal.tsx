import { useState } from 'react';
import { PaintModalShell } from '../PaintModalShell';
import {
  ASPECT_RATIO_OPTIONS,
  RESOLUTION_PRESETS_BY_ASPECT,
} from '../../utils/resolutionMath';

interface SelectByResolutionModalProps {
  onConfirm: (
    width: number,
    height: number,
    aspectRatioLabel: string,
    autoResizeOriginal: boolean
  ) => void;
  onClose: () => void;
}

export function SelectByResolutionModal({
  onConfirm,
  onClose,
}: SelectByResolutionModalProps) {
  const [aspectRatio, setAspectRatio] = useState<string>('16:9');
  const [presets, setPresets] = useState(
    RESOLUTION_PRESETS_BY_ASPECT['16:9']
  );
  const [selectedPresetLabel, setSelectedPresetLabel] = useState<string>(
    '1920 x 1080'
  );
  const [widthPx, setWidthPx] = useState<number>(1920);
  const [heightPx, setHeightPx] = useState<number>(1080);
  const [autoResizeOriginal, setAutoResizeOriginal] = useState<boolean>(true);

  const handleAspectChange = (nextAspect: string) => {
    setAspectRatio(nextAspect);
    const list =
      RESOLUTION_PRESETS_BY_ASPECT[nextAspect] ||
      RESOLUTION_PRESETS_BY_ASPECT['Custom'];
    setPresets(list);
    if (list.length > 0) {
      const preferred =
        list.find((p) => p.width === 1920 && p.height === 1080) || list[0];
      setSelectedPresetLabel(preferred.label);
      setWidthPx(preferred.width);
      setHeightPx(preferred.height);
    }
  };

  const handlePresetChange = (label: string) => {
    setSelectedPresetLabel(label);
    const match = presets.find((p) => p.label === label);
    if (match) {
      setWidthPx(match.width);
      setHeightPx(match.height);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const w = Math.max(1, Math.min(16384, Math.round(widthPx)));
    const h = Math.max(1, Math.min(16384, Math.round(heightPx)));
    onConfirm(w, h, aspectRatio, autoResizeOriginal);
  };

  return (
    <PaintModalShell
      title="Select by resolution"
      onClose={onClose}
      widthClass="w-[340px]"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <fieldset className="border border-[#D0D4DC] dark:border-[#3D4552] p-3 space-y-2.5">
          <legend className="px-1.5 text-[12px] font-medium">
            Select by resolution
          </legend>

          <label className="grid grid-cols-[92px_1fr] items-center gap-2">
            <span>Aspect Ratio</span>
            <select
              value={aspectRatio}
              onChange={(e) => handleAspectChange(e.target.value)}
              className="h-7 px-2 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#16191F]"
            >
              {ASPECT_RATIO_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-[92px_1fr] items-center gap-2">
            <span>Resolution</span>
            <div className="flex items-center gap-1.5">
              <select
                value={selectedPresetLabel}
                onChange={(e) => handlePresetChange(e.target.value)}
                className="flex-1 min-w-0 h-7 px-2 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#16191F]"
              >
                {presets.map((p) => (
                  <option key={p.label} value={p.label}>
                    {p.label}
                  </option>
                ))}
              </select>
              <span className="text-[11.5px] shrink-0">Px</span>
            </div>
          </div>

          <div className="pt-1 text-[12px] font-medium">Custom size</div>

          <div className="grid grid-cols-[92px_1fr] items-center gap-2">
            <span className="flex items-center gap-2">
              <span className="inline-flex w-6 h-5 border border-[#8E8F8F] dark:border-[#4B5563] items-center justify-center text-[10px] bg-white dark:bg-[#16191F]">
                ↔
              </span>
              <span>Width</span>
            </span>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                max={16384}
                value={widthPx}
                onChange={(e) => {
                  const v = Math.max(1, Math.round(Number(e.target.value) || 1));
                  setWidthPx(v);
                  setAspectRatio('Custom');
                }}
                className="flex-1 min-w-0 h-7 px-2 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#16191F] font-mono-tabular"
              />
              <span className="text-[11.5px] shrink-0">Px</span>
            </div>
          </div>

          <div className="grid grid-cols-[92px_1fr] items-center gap-2">
            <span className="flex items-center gap-2">
              <span className="inline-flex w-6 h-5 border border-[#8E8F8F] dark:border-[#4B5563] items-center justify-center text-[10px] bg-white dark:bg-[#16191F]">
                ↕
              </span>
              <span>Height</span>
            </span>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={1}
                max={16384}
                value={heightPx}
                onChange={(e) => {
                  const v = Math.max(1, Math.round(Number(e.target.value) || 1));
                  setHeightPx(v);
                  setAspectRatio('Custom');
                }}
                className="flex-1 min-w-0 h-7 px-2 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#16191F] font-mono-tabular"
              />
              <span className="text-[11.5px] shrink-0">Px</span>
            </div>
          </div>

          <label className="flex items-center gap-2 pt-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={autoResizeOriginal}
              onChange={(e) => setAutoResizeOriginal(e.target.checked)}
              className="accent-[#1979CA]"
            />
            <span>Auto resize orginal image</span>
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
