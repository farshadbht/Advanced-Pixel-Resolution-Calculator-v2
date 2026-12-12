import { useState } from 'react';
import { PaintModalShell } from '../PaintModalShell';
import { CanvasUnit, ColorMode } from '../../types/editor';
import {
  ASPECT_RATIO_OPTIONS,
  RESOLUTION_PRESETS_BY_ASPECT,
  pxToUnit,
  unitToPx,
} from '../../utils/resolutionMath';

interface CanvasPropertiesModalProps {
  isNewMode?: boolean;
  initialWidth: number;
  initialHeight: number;
  initialUnit: CanvasUnit;
  initialColorMode: ColorMode;
  initialTransparent: boolean;
  onApply: (
    width: number,
    height: number,
    unit: CanvasUnit,
    colorMode: ColorMode,
    transparentCanvas: boolean
  ) => void;
  onClose: () => void;
}

export function CanvasPropertiesModal({
  isNewMode = false,
  initialWidth,
  initialHeight,
  initialUnit,
  initialColorMode,
  initialTransparent,
  onApply,
  onClose,
}: CanvasPropertiesModalProps) {
  const [aspectRatio, setAspectRatio] = useState<string>('Custom');
  const [presets, setPresets] = useState(
    RESOLUTION_PRESETS_BY_ASPECT['16:9']
  );
  const [selectedPresetLabel, setSelectedPresetLabel] = useState<string>(
    '1920 x 1080'
  );
  const [widthPx, setWidthPx] = useState<number>(initialWidth || 600);
  const [heightPx, setHeightPx] = useState<number>(initialHeight || 800);
  const [colorMode, setColorMode] = useState<ColorMode>(initialColorMode);
  const [unit, setUnit] = useState<CanvasUnit>(initialUnit);
  const [transparentCanvas, setTransparentCanvas] = useState<boolean>(
    isNewMode ? true : initialTransparent
  );

  const handleAspectChange = (nextAspect: string) => {
    setAspectRatio(nextAspect);
    const list =
      RESOLUTION_PRESETS_BY_ASPECT[nextAspect] ||
      RESOLUTION_PRESETS_BY_ASPECT['Custom'];
    setPresets(list);
    if (list.length > 0 && nextAspect !== 'Custom') {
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
    onApply(w, h, unit, colorMode, transparentCanvas);
  };

  const unitAbbr = unit === 'Pixels' ? 'Px' : unit === 'Inches' ? 'In' : 'Cm';

  return (
    <PaintModalShell
      title={isNewMode ? 'Canvas Properties (New Canvas)' : 'Canvas Properties'}
      onClose={onClose}
      widthClass="w-[430px]"
    >
      <form onSubmit={handleSubmit} className="space-y-4 min-w-0">
        <fieldset className="w-full min-w-0 box-border border border-[#D0D4DC] dark:border-[#3D4552] p-3 space-y-2.5 overflow-hidden">
          <legend className="px-1.5 text-[12px] font-medium">
            Canvas Dimensions
          </legend>

          <label className="grid grid-cols-[100px_minmax(0,1fr)] items-center gap-2">
            <span>Aspect Ratio</span>
            <select
              value={aspectRatio}
              onChange={(e) => handleAspectChange(e.target.value)}
              className="w-full min-w-0 h-7 px-2 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#16191F]"
            >
              {ASPECT_RATIO_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-[100px_minmax(0,1fr)] items-center gap-2">
            <span>Resolution</span>
            <div className="flex items-center gap-1.5 min-w-0">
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
              <span className="text-[11.5px] w-6 shrink-0">Px</span>
            </div>
          </div>

          <div className="pt-1 text-[12px] font-medium">Custom size</div>

          <div className="grid grid-cols-[100px_minmax(0,1fr)] items-center gap-2">
            <span className="flex items-center gap-2">
              <span className="inline-flex w-6 h-5 border border-[#8E8F8F] dark:border-[#4B5563] items-center justify-center text-[10px] bg-white dark:bg-[#16191F] shrink-0">
                ↔
              </span>
              <span>Width</span>
            </span>
            <div className="flex items-center gap-1.5 min-w-0">
              <input
                type="number"
                step={unit === 'Pixels' ? 1 : 0.01}
                min={unit === 'Pixels' ? 1 : 0.05}
                value={
                  unit === 'Pixels'
                    ? widthPx
                    : Number(pxToUnit(widthPx, unit))
                }
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  if (!Number.isNaN(val) && val > 0) {
                    setWidthPx(unitToPx(val, unit));
                    setAspectRatio('Custom');
                  }
                }}
                className="flex-1 min-w-0 h-7 px-2 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#16191F] font-mono-tabular"
              />
              <span className="text-[11.5px] w-6 shrink-0">{unitAbbr}</span>
            </div>
          </div>

          <div className="grid grid-cols-[100px_minmax(0,1fr)] items-center gap-2">
            <span className="flex items-center gap-2">
              <span className="inline-flex w-6 h-5 border border-[#8E8F8F] dark:border-[#4B5563] items-center justify-center text-[10px] bg-white dark:bg-[#16191F] shrink-0">
                ↕
              </span>
              <span>Height</span>
            </span>
            <div className="flex items-center gap-1.5 min-w-0">
              <input
                type="number"
                step={unit === 'Pixels' ? 1 : 0.01}
                min={unit === 'Pixels' ? 1 : 0.05}
                value={
                  unit === 'Pixels'
                    ? heightPx
                    : Number(pxToUnit(heightPx, unit))
                }
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  if (!Number.isNaN(val) && val > 0) {
                    setHeightPx(unitToPx(val, unit));
                    setAspectRatio('Custom');
                  }
                }}
                className="flex-1 min-w-0 h-7 px-2 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#16191F] font-mono-tabular"
              />
              <span className="text-[11.5px] w-6 shrink-0">{unitAbbr}</span>
            </div>
          </div>
        </fieldset>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-3 min-w-0">
            <fieldset className="w-full min-w-0 box-border border border-[#D0D4DC] dark:border-[#3D4552] p-2.5 space-y-1.5">
              <legend className="px-1 text-[12px]">Colors</legend>
              {(['Black and white', 'Color'] as ColorMode[]).map((mode) => (
                <label key={mode} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="colorMode"
                    checked={colorMode === mode}
                    onChange={() => setColorMode(mode)}
                    className="accent-[#1979CA]"
                  />
                  <span>{mode}</span>
                </label>
              ))}
            </fieldset>

            <fieldset className="w-full min-w-0 box-border border border-[#D0D4DC] dark:border-[#3D4552] p-2.5">
              <legend className="px-1 text-[12px]">Transparency</legend>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={transparentCanvas}
                  onChange={(e) => setTransparentCanvas(e.target.checked)}
                  className="accent-[#1979CA]"
                />
                <span>Transparent canvas</span>
              </label>
            </fieldset>
          </div>

          <fieldset className="w-full min-w-0 box-border border border-[#D0D4DC] dark:border-[#3D4552] p-2.5 space-y-1.5 self-start">
            <legend className="px-1 text-[12px]">Units</legend>
            {(['Inches', 'Centimeters', 'Pixels'] as CanvasUnit[]).map((u) => (
              <label key={u} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="units"
                  checked={unit === u}
                  onChange={() => setUnit(u)}
                  className="accent-[#1979CA]"
                />
                <span>{u}</span>
              </label>
            ))}
          </fieldset>
        </div>

        <div className="flex justify-end gap-2 pt-1">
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
