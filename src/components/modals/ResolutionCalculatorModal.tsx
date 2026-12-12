import { useMemo, useState } from 'react';
import { PaintModalShell } from '../PaintModalShell';
import {
  CALCULATOR_ASPECT_RATIOS,
  DIVISOR_OPTIONS,
  calculateOptimalResolution,
} from '../../utils/resolutionMath';

interface ResolutionCalculatorModalProps {
  onCreateCanvas: (
    width: number,
    height: number,
    transparentCanvas: boolean
  ) => void;
  onClose: () => void;
}

export function ResolutionCalculatorModal({
  onCreateCanvas,
  onClose,
}: ResolutionCalculatorModalProps) {
  const [targetMp, setTargetMp] = useState<string>('1');
  const [aspectRatio, setAspectRatio] = useState<string>('16:9');
  const [divisor, setDivisor] = useState<number>(64);
  const [customRatio, setCustomRatio] = useState<string>('5:4');
  const [transparentCanvas, setTransparentCanvas] = useState<boolean>(true);
  const [calcSeed, setCalcSeed] = useState<number>(0);

  const result = useMemo(() => {
    void calcSeed;
    const parsedMp = parseFloat(targetMp);
    const effectiveMp =
      Number.isFinite(parsedMp) && parsedMp > 0 ? parsedMp : 1;
    return calculateOptimalResolution(
      effectiveMp,
      aspectRatio,
      divisor,
      customRatio
    );
  }, [targetMp, aspectRatio, divisor, customRatio, calcSeed]);

  const signMp = result.diffMp >= 0 ? '+' : '';
  const signPct = result.diffPercent >= 0 ? '+' : '';

  return (
    <PaintModalShell
      title="Resolution Calculator"
      onClose={onClose}
      widthClass="w-[460px]"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onCreateCanvas(result.width, result.height, transparentCanvas);
        }}
        className="space-y-3"
      >
        <div className="border border-[#D0D4DC] dark:border-[#3D4552] bg-white dark:bg-[#1A1E24] p-3.5 space-y-2.5">
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="block text-[12px] font-medium">
                Target megapixels (MP)
              </span>
              <input
                type="number"
                step="any"
                min="0.0001"
                value={targetMp}
                onChange={(e) => setTargetMp(e.target.value)}
                className="w-full h-7 px-2 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#14171C] font-mono-tabular"
              />
            </label>

            <label className="block space-y-1">
              <span className="block text-[12px] font-medium">Aspect ratio</span>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value)}
                className="w-full h-7 px-2 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#14171C]"
              >
                {CALCULATOR_ASPECT_RATIOS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="block text-[12px] font-medium">
                Dimensions divisible by
              </span>
              <select
                value={divisor}
                onChange={(e) => setDivisor(Number(e.target.value))}
                className="w-full h-7 px-2 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#14171C] font-mono-tabular"
              >
                {DIVISOR_OPTIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span
                className={`block text-[12px] font-medium ${
                  aspectRatio !== 'Custom' ? 'opacity-60' : ''
                }`}
              >
                Custom aspect ratio
              </span>
              <input
                type="text"
                value={customRatio}
                disabled={aspectRatio !== 'Custom'}
                onChange={(e) => setCustomRatio(e.target.value)}
                placeholder="e.g. 5:4"
                className="w-full h-7 px-2 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#14171C] font-mono-tabular disabled:opacity-55"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={transparentCanvas}
              onChange={(e) => setTransparentCanvas(e.target.checked)}
              className="accent-[#1979CA]"
            />
            <span>Transparent canvas</span>
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setCalcSeed((s) => s + 1)}
            className="h-7 border border-[#ADADAD] dark:border-[#4B5563] bg-[#E1E1E1] dark:bg-[#2A303B] hover:bg-[#D5E6F7] dark:hover:bg-[#364152] cursor-pointer font-medium"
          >
            Calculate
          </button>
          <button
            type="submit"
            className="h-7 border border-[#0078D7] bg-[#E1E1E1] dark:bg-[#2F3744] hover:bg-[#CCE4F7] dark:hover:bg-[#3A475C] cursor-pointer font-medium"
          >
            Create Canvas
          </button>
          <button
            type="button"
            onClick={onClose}
            className="h-7 border border-[#ADADAD] dark:border-[#4B5563] bg-[#E1E1E1] dark:bg-[#2A303B] hover:bg-[#E5E5E5] dark:hover:bg-[#363E4B] cursor-pointer"
          >
            Cancel
          </button>
        </div>

        <div className="border border-[#D0D4DC] dark:border-[#3D4552] bg-white dark:bg-[#1A1E24] p-4 space-y-2.5">
          <div>
            <div className="text-xl font-bold font-mono-tabular text-[#1979CA] dark:text-blue-400">
              {result.width.toLocaleString()} × {result.height.toLocaleString()}
            </div>
            <div className="text-[11.5px] text-[#555] dark:text-slate-400">
              Width × Height (pixels)
            </div>
          </div>

          <div className="space-y-1.5 pt-1 text-[12px] font-mono-tabular">
            <div>
              Actual size: {result.actualPixels.toLocaleString()} pixels (
              {result.actualMp.toFixed(4)} MP used)
            </div>
            <div>
              Aspect ratio: {result.actualRatioDecimal.toFixed(5)}:1 (requested{' '}
              {result.requestedRatioLabel}; actual {result.simplifiedRatioLabel})
            </div>
            <div>
              Divisibility: width and height are both divisible by{' '}
              {result.divisor}
            </div>
            <div>
              Difference from target: {signMp}
              {result.diffMp.toFixed(4)} MP ({signPct}
              {result.diffPercent.toFixed(2)}%)
            </div>
            <div className="text-[#555] dark:text-slate-400 pt-1">
              Target estimate: {result.targetMp.toFixed(4)} MP • Selected
              divisor: {result.divisor}
            </div>
          </div>
        </div>
      </form>
    </PaintModalShell>
  );
}
