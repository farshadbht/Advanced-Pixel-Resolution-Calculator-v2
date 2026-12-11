import { useState } from 'react';
import { PaintModalShell } from '../PaintModalShell';
import { ResizeFitMode } from '../../types/editor';

interface CalculatorConflictModalProps {
  targetWidth: number;
  targetHeight: number;
  currentWidth: number;
  currentHeight: number;
  onReplace: () => void;
  onResize: (mode: ResizeFitMode) => void;
  onCancel: () => void;
}

export function CalculatorConflictModal({
  targetWidth,
  targetHeight,
  currentWidth,
  currentHeight,
  onReplace,
  onResize,
  onCancel,
}: CalculatorConflictModalProps) {
  const [fitMode, setFitMode] = useState<ResizeFitMode>('fit');

  return (
    <PaintModalShell
      title="Canvas Already Open"
      onClose={onCancel}
      widthClass="w-[440px]"
    >
      <div className="space-y-4">
        <p className="text-[12.5px] leading-relaxed">
          A canvas ({currentWidth} × {currentHeight} px) is currently open. How
          would you like to apply the calculated resolution of{' '}
          <strong className="font-mono-tabular">
            {targetWidth} × {targetHeight} px
          </strong>
          ?
        </p>

        <div className="border border-[#D0D4DC] dark:border-[#3D4552] bg-white dark:bg-[#1A1E24] p-3 space-y-2">
          <div className="text-[12px] font-semibold">
            If resizing existing canvas, choose scaling behavior:
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                {
                  id: 'fit',
                  title: 'Fit',
                  desc: 'Pad with Color 2',
                },
                {
                  id: 'stretch',
                  title: 'Stretch',
                  desc: 'Scale exact W × H',
                },
                {
                  id: 'fill',
                  title: 'Fill',
                  desc: 'Center-crop fill',
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFitMode(opt.id)}
                className={`p-2 text-left border cursor-pointer ${
                  fitMode === opt.id
                    ? 'bg-[#CCE4F7] dark:bg-[#2D4463] border-[#0078D7]'
                    : 'border-[#D0D4DC] dark:border-[#3D4552] hover:bg-[#F3F4F6] dark:hover:bg-[#252A33]'
                }`}
              >
                <div className="font-semibold text-[12px]">{opt.title}</div>
                <div className="text-[10.5px] text-[#555] dark:text-slate-400">
                  {opt.desc}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onReplace}
            className="px-3.5 h-7 border border-[#0078D7] bg-[#E1E1E1] dark:bg-[#2F3744] hover:bg-[#CCE4F7] dark:hover:bg-[#3A475C] font-medium cursor-pointer"
          >
            Replace canvas
          </button>
          <button
            type="button"
            onClick={() => onResize(fitMode)}
            className="px-3.5 h-7 border border-[#0078D7] bg-[#E1E1E1] dark:bg-[#2F3744] hover:bg-[#CCE4F7] dark:hover:bg-[#3A475C] font-medium cursor-pointer"
          >
            Resize canvas ({fitMode.charAt(0).toUpperCase() + fitMode.slice(1)})
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="px-4 h-7 border border-[#ADADAD] dark:border-[#4B5563] bg-[#E1E1E1] dark:bg-[#2A303B] hover:bg-[#E5E5E5] dark:hover:bg-[#363E4B] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    </PaintModalShell>
  );
}
