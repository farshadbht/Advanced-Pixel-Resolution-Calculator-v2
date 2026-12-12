import { useState } from 'react';
import { PaintModalShell } from '../PaintModalShell';
import { resolveBaseHexColor } from '../../constants/palette';
import { hexToRgb, rgbToHex } from '../../utils/canvasAlgorithms';

interface EditColorsModalProps {
  initialColor: string;
  activeSlot: 1 | 2;
  onApply: (hex: string, slot: 1 | 2) => void;
  onClose: () => void;
}

export function EditColorsModal({
  initialColor,
  activeSlot,
  onApply,
  onClose,
}: EditColorsModalProps) {
  const [hex, setHex] = useState<string>(() => resolveBaseHexColor(initialColor));
  const [slot, setSlot] = useState<1 | 2>(activeSlot);

  const rgb = hexToRgb(hex);

  const updateChannel = (channel: 'r' | 'g' | 'b', value: number) => {
    const clamped = Math.max(0, Math.min(255, Math.round(value || 0)));
    const next = { ...rgb, [channel]: clamped };
    setHex(rgbToHex(next.r, next.g, next.b));
  };

  return (
    <PaintModalShell title="Edit colors" onClose={onClose} widthClass="w-[340px]">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onApply(hex, slot);
        }}
        className="space-y-4"
      >
        <div className="flex items-center gap-3">
          <input
            type="color"
            value={hex}
            onChange={(e) => setHex(e.target.value)}
            className="w-20 h-20 p-0 border border-[#8E8F8F] dark:border-[#4B5563] cursor-pointer bg-transparent"
          />
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-[11.5px] w-10">Target:</span>
              <button
                type="button"
                onClick={() => setSlot(1)}
                className={`px-2 py-0.5 border text-[11.5px] cursor-pointer ${
                  slot === 1
                    ? 'bg-[#CCE4F7] dark:bg-[#2D4463] border-[#0078D7]'
                    : 'border-[#C5CBD3] dark:border-[#4B5563]'
                }`}
              >
                Color 1
              </button>
              <button
                type="button"
                onClick={() => setSlot(2)}
                className={`px-2 py-0.5 border text-[11.5px] cursor-pointer ${
                  slot === 2
                    ? 'bg-[#CCE4F7] dark:bg-[#2D4463] border-[#0078D7]'
                    : 'border-[#C5CBD3] dark:border-[#4B5563]'
                }`}
              >
                Color 2
              </button>
            </div>

            <label className="flex items-center justify-between gap-2">
              <span>Hex:</span>
              <input
                type="text"
                value={hex.toUpperCase()}
                onChange={(e) => {
                  const v = e.target.value;
                  if (/^#[0-9A-Fa-f]{0,6}$/.test(v)) setHex(v);
                }}
                className="w-28 h-7 px-2 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#16191F] font-mono-tabular"
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <label className="space-y-1">
            <span className="block text-[11px]">Red (0–255)</span>
            <input
              type="number"
              min={0}
              max={255}
              value={rgb.r}
              onChange={(e) => updateChannel('r', Number(e.target.value))}
              className="w-full h-7 px-2 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#16191F] font-mono-tabular"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-[11px]">Green (0–255)</span>
            <input
              type="number"
              min={0}
              max={255}
              value={rgb.g}
              onChange={(e) => updateChannel('g', Number(e.target.value))}
              className="w-full h-7 px-2 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#16191F] font-mono-tabular"
            />
          </label>
          <label className="space-y-1">
            <span className="block text-[11px]">Blue (0–255)</span>
            <input
              type="number"
              min={0}
              max={255}
              value={rgb.b}
              onChange={(e) => updateChannel('b', Number(e.target.value))}
              className="w-full h-7 px-2 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#16191F] font-mono-tabular"
            />
          </label>
        </div>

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
