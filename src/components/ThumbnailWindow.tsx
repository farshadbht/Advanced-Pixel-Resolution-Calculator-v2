import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface ThumbnailWindowProps {
  sourceCanvas: HTMLCanvasElement | null;
  revision: number;
  width: number;
  height: number;
  onClose: () => void;
}

export function ThumbnailWindow({
  sourceCanvas,
  revision,
  width,
  height,
  onClose,
}: ThumbnailWindowProps) {
  const thumbRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const dst = thumbRef.current;
    if (!dst || !sourceCanvas) return;
    const maxW = 220;
    const maxH = 160;
    const scale = Math.min(maxW / Math.max(1, width), maxH / Math.max(1, height));
    const drawW = Math.max(1, Math.round(width * scale));
    const drawH = Math.max(1, Math.round(height * scale));
    dst.width = drawW;
    dst.height = drawH;
    const ctx = dst.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, drawW, drawH);
    ctx.drawImage(sourceCanvas, 0, 0, drawW, drawH);
  }, [sourceCanvas, revision, width, height]);

  return (
    <div className="fixed right-5 bottom-10 z-20 w-[244px] border border-[#888C94] dark:border-[#3D4552] bg-[#F5F6F7] dark:bg-[#232830] shadow-xl">
      <div className="flex items-center justify-between h-6 px-2.5 bg-[#FFB900] dark:bg-[#D97706] text-[#1A1A1A] text-[11.5px] font-semibold">
        <span>Thumbnail</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Thumbnail"
          className="w-5 h-5 flex items-center justify-center hover:bg-black/10 cursor-pointer"
        >
          <X className="w-3 h-3" />
        </button>
      </div>
      <div className="p-2.5 flex flex-col items-center justify-center bg-[#DCE2EC] dark:bg-[#14171D] min-h-[120px]">
        <canvas
          ref={thumbRef}
          className="border border-[#9DA3AE] dark:border-[#3D4552] bg-white shadow-xs"
        />
        <div className="mt-1.5 text-[10.5px] font-mono-tabular text-[#4B5563] dark:text-slate-400">
          {width} × {height} px
        </div>
      </div>
    </div>
  );
}
