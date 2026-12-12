import { Calculator, FilePlus2, FolderOpen, Settings2 } from 'lucide-react';
import { RecentPicture } from '../types/editor';

interface EmptyWorkspaceProps {
  recentPictures: RecentPicture[];
  onNewCanvas: () => void;
  onOpenImage: () => void;
  onOpenCalculator: () => void;
  onOpenProperties: () => void;
  onOpenRecent: (item: RecentPicture) => void;
}

export function EmptyWorkspace({
  recentPictures,
  onNewCanvas,
  onOpenImage,
  onOpenCalculator,
  onOpenProperties,
  onOpenRecent,
}: EmptyWorkspaceProps) {
  return (
    <div className="flex-1 flex items-center justify-center p-6 overflow-auto bg-[#CFD6E5] dark:bg-[#12151A]">
      <div className="w-full max-w-[540px] border border-[#B8C0CE] dark:border-[#343B46] bg-white dark:bg-[#1E2229] text-[#1E1E1E] dark:text-slate-100 shadow-sm">
        <div className="h-1.5 bg-[#1979CA] dark:bg-[#2563EB]" />

        <div className="p-7 space-y-6">
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold tracking-tight">
              No Canvas Open
            </h2>
            <p className="text-[13px] text-[#4B5563] dark:text-slate-400 leading-relaxed">
              Create a new transparent canvas, open a .psd project or image,
              drag and drop an image file here, or compute divisible dimensions.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onNewCanvas}
              className="flex items-center gap-3 p-3 text-left border border-[#D0D4DC] dark:border-[#343B46] bg-[#F8F9FB] dark:bg-[#252A33] hover:bg-[#E5F1FB] dark:hover:bg-[#2F3744] hover:border-[#1979CA] cursor-pointer transition-colors"
            >
              <FilePlus2 className="w-5 h-5 text-[#1979CA] dark:text-blue-400 shrink-0" />
              <div>
                <div className="text-[13px] font-semibold">New Canvas</div>
                <div className="text-[11px] text-[#666] dark:text-slate-400">
                  600 × 800 px · Transparent
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenImage}
              className="flex items-center gap-3 p-3 text-left border border-[#D0D4DC] dark:border-[#343B46] bg-[#F8F9FB] dark:bg-[#252A33] hover:bg-[#E5F1FB] dark:hover:bg-[#2F3744] hover:border-[#1979CA] cursor-pointer transition-colors"
            >
              <FolderOpen className="w-5 h-5 text-[#D97706] dark:text-amber-400 shrink-0" />
              <div>
                <div className="text-[13px] font-semibold">Open Project / Image</div>
                <div className="text-[11px] text-[#666] dark:text-slate-400">
                  PSD, PNG, JPEG, WEBP, BMP
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenCalculator}
              className="flex items-center gap-3 p-3 text-left border border-[#D0D4DC] dark:border-[#343B46] bg-[#F8F9FB] dark:bg-[#252A33] hover:bg-[#E5F1FB] dark:hover:bg-[#2F3744] hover:border-[#1979CA] cursor-pointer transition-colors"
            >
              <Calculator className="w-5 h-5 text-[#DC2626] dark:text-rose-400 shrink-0" />
              <div>
                <div className="text-[13px] font-semibold">
                  Resolution Calculator
                </div>
                <div className="text-[11px] text-[#666] dark:text-slate-400">
                  Optimal MP & divisible sizing
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenProperties}
              className="flex items-center gap-3 p-3 text-left border border-[#D0D4DC] dark:border-[#343B46] bg-[#F8F9FB] dark:bg-[#252A33] hover:bg-[#E5F1FB] dark:hover:bg-[#2F3744] hover:border-[#1979CA] cursor-pointer transition-colors"
            >
              <Settings2 className="w-5 h-5 text-[#6366F1] dark:text-indigo-400 shrink-0" />
              <div>
                <div className="text-[13px] font-semibold">
                  Canvas Properties
                </div>
                <div className="text-[11px] text-[#666] dark:text-slate-400">
                  Aspect presets & Comfy Ui sizes
                </div>
              </div>
            </button>
          </div>

          {recentPictures.length > 0 && (
            <div className="pt-2 border-t border-[#E2E4E8] dark:border-[#343B46]">
              <div className="text-[11.5px] font-semibold text-[#555] dark:text-slate-400 mb-2">
                Recent pictures
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {recentPictures.slice(0, 4).map((item, idx) => (
                  <button
                    key={`${idx}-${item.fileName}`}
                    type="button"
                    onClick={() => onOpenRecent(item)}
                    className="text-[12px] text-[#1979CA] dark:text-blue-400 hover:underline truncate max-w-[200px] cursor-pointer"
                  >
                    {idx + 1}. {item.fileName}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
