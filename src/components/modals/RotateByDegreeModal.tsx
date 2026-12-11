import { useState } from 'react';
import { PaintModalShell } from '../PaintModalShell';

interface RotateByDegreeModalProps {
  onApply: (degrees: number) => void;
  onClose: () => void;
}

export function RotateByDegreeModal({
  onApply,
  onClose,
}: RotateByDegreeModalProps) {
  const [degrees, setDegrees] = useState<string>('45');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(degrees);
    if (!Number.isNaN(parsed)) {
      onApply(parsed);
    }
  };

  return (
    <PaintModalShell
      title="Rotate by degree"
      onClose={onClose}
      widthClass="w-[300px]"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <label className="block space-y-1">
            <span className="block font-medium">Rotation angle (degrees):</span>
            <div className="flex items-center gap-2">
              <input
                type="number"
                step="0.5"
                min="-360"
                max="360"
                autoFocus
                value={degrees}
                onChange={(e) => setDegrees(e.target.value)}
                className="flex-1 h-7 px-2 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#16191F] font-mono-tabular"
              />
              <span className="text-[12px]">deg</span>
            </div>
          </label>

          <div className="flex items-center gap-1.5 pt-1">
            {[-45, -15, 15, 45].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setDegrees(String(preset))}
                className="flex-1 h-6 text-[11px] font-mono-tabular border border-[#C5CBD3] dark:border-[#4B5563] bg-white dark:bg-[#1A1E24] hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] cursor-pointer"
              >
                {preset > 0 ? `+${preset}°` : `${preset}°`}
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="submit"
            className="w-20 h-7 border border-[#0078D7] bg-[#E1E1E1] dark:bg-[#2F3744] hover:bg-[#CCE4F7] dark:hover:bg-[#3A475C] font-medium cursor-pointer"
          >
            OK
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-20 h-7 border border-[#ADADAD] dark:border-[#4B5563] bg-[#E1E1E1] dark:bg-[#2A303B] hover:bg-[#E5E5E5] dark:hover:bg-[#363E4B] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </form>
    </PaintModalShell>
  );
}
