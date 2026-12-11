import { CanvasUnit, Point } from '../types/editor';

interface RulersProps {
  width: number;
  height: number;
  zoom: number;
  unit: CanvasUnit;
  cursorPos: Point | null;
  scrollLeft: number;
  scrollTop: number;
}

function getStepForUnit(unit: CanvasUnit, zoom: number): { majorPx: number; label: (px: number) => string } {
  if (unit === 'Inches') {
    const pxPerInch = 96;
    const majorPx = zoom < 0.6 ? pxPerInch * 2 : pxPerInch;
    return {
      majorPx,
      label: (px) => (px / pxPerInch).toFixed(0),
    };
  }
  if (unit === 'Centimeters') {
    const pxPerCm = 96 / 2.54;
    const majorPx = zoom < 0.6 ? pxPerCm * 5 : pxPerCm * 2;
    return {
      majorPx,
      label: (px) => (px / pxPerCm).toFixed(0),
    };
  }
  const majorPx = zoom < 0.4 ? 200 : zoom < 0.8 ? 100 : 50;
  return {
    majorPx,
    label: (px) => String(Math.round(px)),
  };
}

export function HorizontalRuler({
  width,
  zoom,
  unit,
  cursorPos,
  scrollLeft,
}: Omit<RulersProps, 'height' | 'scrollTop'>) {
  const { majorPx, label } = getStepForUnit(unit, zoom);
  const ticks: number[] = [];
  for (let px = 0; px <= width; px += majorPx) {
    ticks.push(px);
  }

  return (
    <div className="h-5 shrink-0 bg-[#F5F6F7] dark:bg-[#1E2229] border-b border-[#C8CED8] dark:border-[#343B46] relative overflow-hidden select-none text-[10px] font-mono-tabular text-[#555] dark:text-slate-400">
      <div
        className="relative h-full"
        style={{
          transform: `translateX(${20 - scrollLeft}px)`,
          width: `${Math.max(width * zoom + 40, 200)}px`,
        }}
      >
        {ticks.map((px) => (
          <div
            key={px}
            className="absolute top-0 bottom-0 border-l border-[#9DA3AE] dark:border-[#4B5563] pl-1 flex items-start pt-0.5"
            style={{ left: `${px * zoom}px` }}
          >
            {label(px)}
          </div>
        ))}
        {cursorPos && (
          <div
            className="absolute top-0 bottom-0 w-px bg-[#1979CA] dark:bg-blue-400"
            style={{ left: `${cursorPos.x * zoom}px` }}
          />
        )}
      </div>
    </div>
  );
}

export function VerticalRuler({
  height,
  zoom,
  unit,
  cursorPos,
  scrollTop,
}: Omit<RulersProps, 'width' | 'scrollLeft'>) {
  const { majorPx, label } = getStepForUnit(unit, zoom);
  const ticks: number[] = [];
  for (let px = 0; px <= height; px += majorPx) {
    ticks.push(px);
  }

  return (
    <div className="w-5 shrink-0 bg-[#F5F6F7] dark:bg-[#1E2229] border-r border-[#C8CED8] dark:border-[#343B46] relative overflow-hidden select-none text-[9.5px] font-mono-tabular text-[#555] dark:text-slate-400">
      <div
        className="relative w-full"
        style={{
          transform: `translateY(${20 - scrollTop}px)`,
          height: `${Math.max(height * zoom + 40, 200)}px`,
        }}
      >
        {ticks.map((px) => (
          <div
            key={px}
            className="absolute left-0 right-0 border-t border-[#9DA3AE] dark:border-[#4B5563] pt-0.5 flex justify-center"
            style={{ top: `${px * zoom}px` }}
          >
            <span className="[writing-mode:vertical-rl] rotate-180 leading-none">
              {label(px)}
            </span>
          </div>
        ))}
        {cursorPos && (
          <div
            className="absolute left-0 right-0 h-px bg-[#1979CA] dark:bg-blue-400"
            style={{ top: `${cursorPos.y * zoom}px` }}
          />
        )}
      </div>
    </div>
  );
}
