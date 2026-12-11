import { Minus, Plus } from 'lucide-react';
import { Point, Rect } from '../types/editor';

interface StatusBarProps {
  hasCanvas: boolean;
  cursorPos: Point | null;
  selectionBox: Rect | null;
  previewLabel: string | null;
  canvasWidth: number;
  canvasHeight: number;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
}

export function StatusBar({
  hasCanvas,
  cursorPos,
  selectionBox,
  previewLabel,
  canvasWidth,
  canvasHeight,
  zoom,
  onZoomChange,
  onZoomIn,
  onZoomOut,
}: StatusBarProps) {
  return (
    <footer className="h-6 shrink-0 flex items-center justify-between px-2.5 text-[11.5px] bg-[#F5F6F7] dark:bg-[#1E2229] border-t border-[#D4D4D4] dark:border-[#343B46] text-[#333] dark:text-slate-300 select-none">
      <div className="flex items-center divide-x divide-[#D4D4D4] dark:divide-[#343B46] min-w-0">
        {/* Cursor X, Y coordinates */}
        <div className="pr-3 w-36 font-mono-tabular truncate">
          {hasCanvas && cursorPos
            ? `${cursorPos.x}, ${cursorPos.y}px`
            : '—'}
        </div>

        {/* Active selection or Select by resolution preview readout */}
        <div className="px-3 w-52 font-mono-tabular truncate">
          {previewLabel ? (
            <span className="text-[#1979CA] dark:text-blue-400 font-medium">
              {previewLabel}
            </span>
          ) : selectionBox ? (
            `${selectionBox.width} × ${selectionBox.height}px`
          ) : (
            ''
          )}
        </div>

        {/* Current canvas resolution */}
        <div className="px-3 font-mono-tabular truncate">
          {hasCanvas ? `${canvasWidth} × ${canvasHeight}px` : 'No canvas'}
        </div>
      </div>

      {/* Right Zoom Slider & Readout */}
      <div className="flex items-center gap-2 shrink-0">
        <span className="w-11 text-right font-mono-tabular">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={onZoomOut}
          disabled={!hasCanvas}
          title="Zoom out"
          className="w-4 h-4 rounded-full border border-[#888] dark:border-slate-500 flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-40 cursor-pointer disabled:cursor-default"
        >
          <Minus className="w-2.5 h-2.5" />
        </button>
        <input
          type="range"
          min={25}
          max={400}
          step={25}
          disabled={!hasCanvas}
          value={Math.round(zoom * 100)}
          onChange={(e) => onZoomChange(Number(e.target.value) / 100)}
          aria-label="Zoom level"
          className="w-24 h-1 accent-[#1979CA] dark:accent-blue-500 cursor-pointer disabled:opacity-40"
        />
        <button
          type="button"
          onClick={onZoomIn}
          disabled={!hasCanvas}
          title="Zoom in"
          className="w-4 h-4 rounded-full border border-[#888] dark:border-slate-500 flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 disabled:opacity-40 cursor-pointer disabled:cursor-default"
        >
          <Plus className="w-2.5 h-2.5" />
        </button>
      </div>
    </footer>
  );
}
