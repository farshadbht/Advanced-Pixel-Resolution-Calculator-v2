import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { ActiveSelection, EditorLayer } from '../types/editor';
import { compositeLayersToCanvas } from '../utils/contourAndPsd';
import { hexToRgb } from '../utils/canvasAlgorithms';

interface ThumbnailWindowProps {
  layers: EditorLayer[];
  activeSelection: ActiveSelection | null;
  transparentSelection: boolean;
  color2: string;
  revision: number;
  width: number;
  height: number;
  onClose: () => void;
}

export function ThumbnailWindow({
  layers,
  activeSelection,
  transparentSelection,
  color2,
  revision,
  width,
  height,
  onClose,
}: ThumbnailWindowProps) {
  const thumbRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const dst = thumbRef.current;
    if (!dst) return;
    const comp = compositeLayersToCanvas(width, height, layers);
    if (activeSelection) {
      const cctx = comp.getContext('2d')!;
      const off = document.createElement('canvas');
      off.width = activeSelection.width;
      off.height = activeSelection.height;
      const imgCopy = new ImageData(
        new Uint8ClampedArray(activeSelection.imageData.data),
        activeSelection.width,
        activeSelection.height
      );
      if (activeSelection.mask) {
        for (let i = 0; i < activeSelection.mask.length; i++) {
          if (activeSelection.mask[i] === 0) imgCopy.data[i * 4 + 3] = 0;
        }
      }
      if (transparentSelection || activeSelection.transparent) {
        const { r: r2, g: g2, b: b2 } = hexToRgb(color2);
        for (let i = 0; i < imgCopy.data.length; i += 4) {
          if (
            Math.abs(imgCopy.data[i] - r2) <= 10 &&
            Math.abs(imgCopy.data[i + 1] - g2) <= 10 &&
            Math.abs(imgCopy.data[i + 2] - b2) <= 10
          ) {
            imgCopy.data[i + 3] = 0;
          }
        }
      }
      off.getContext('2d')!.putImageData(imgCopy, 0, 0);
      cctx.save();
      cctx.translate(
        activeSelection.x + activeSelection.displayWidth / 2,
        activeSelection.y + activeSelection.displayHeight / 2
      );
      cctx.rotate((activeSelection.rotationDeg * Math.PI) / 180);
      cctx.drawImage(
        off,
        -activeSelection.displayWidth / 2,
        -activeSelection.displayHeight / 2,
        activeSelection.displayWidth,
        activeSelection.displayHeight
      );
      cctx.restore();
    }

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
    ctx.drawImage(comp, 0, 0, drawW, drawH);
  }, [layers, activeSelection, transparentSelection, color2, revision, width, height]);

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
          className="border border-[#9DA3AE] dark:border-[#3D4552] checkerboard-bg shadow-xs"
        />
        <div className="mt-1.5 text-[10.5px] font-mono-tabular text-[#4B5563] dark:text-slate-400">
          {width} × {height} px
        </div>
      </div>
    </div>
  );
}
