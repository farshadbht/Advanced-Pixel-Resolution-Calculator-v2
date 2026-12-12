import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

interface PaintModalShellProps {
  title: string;
  onClose: () => void;
  widthClass?: string;
  children: React.ReactNode;
}

interface ModalPosition {
  x: number;
  y: number;
}

interface DragState {
  startClientX: number;
  startClientY: number;
  originX: number;
  originY: number;
  width: number;
  height: number;
}

function clampPositionToViewport(
  x: number,
  y: number,
  width: number,
  height: number
): ModalPosition {
  const maxX = Math.max(0, window.innerWidth - width);
  const maxY = Math.max(0, window.innerHeight - height);
  return {
    x: Math.min(Math.max(0, x), maxX),
    y: Math.min(Math.max(0, y), maxY),
  };
}

export function PaintModalShell({
  title,
  onClose,
  widthClass = 'w-[420px]',
  children,
}: PaintModalShellProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<DragState | null>(null);
  const [position, setPosition] = useState<ModalPosition | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  useEffect(() => {
    if (!isDragging) return;

    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag) return;
      const nextX = drag.originX + (e.clientX - drag.startClientX);
      const nextY = drag.originY + (e.clientY - drag.startClientY);
      setPosition(
        clampPositionToViewport(nextX, nextY, drag.width, drag.height)
      );
    };

    const handlePointerEnd = () => {
      dragStateRef.current = null;
      setIsDragging(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
    window.addEventListener('blur', handlePointerEnd);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
      window.removeEventListener('blur', handlePointerEnd);
    };
  }, [isDragging]);

  const hasCustomPosition = position !== null;

  useEffect(() => {
    if (!hasCustomPosition) return;

    const handleResize = () => {
      const el = dialogRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setPosition((prev) =>
        prev
          ? clampPositionToViewport(prev.x, prev.y, rect.width, rect.height)
          : null
      );
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [hasCustomPosition]);

  const handleTitlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if ((e.target as HTMLElement).closest('button')) return;
      const el = dialogRef.current;
      if (!el) return;

      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const clamped = clampPositionToViewport(
        rect.left,
        rect.top,
        rect.width,
        rect.height
      );
      dragStateRef.current = {
        startClientX: e.clientX,
        startClientY: e.clientY,
        originX: clamped.x,
        originY: clamped.y,
        width: rect.width,
        height: rect.height,
      };
      setPosition(clamped);
      setIsDragging(true);
    },
    []
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/35 dark:bg-black/55 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={
          position
            ? { left: `${position.x}px`, top: `${position.y}px` }
            : undefined
        }
        className={`${position ? 'fixed' : ''} ${widthClass} max-w-[calc(100vw-32px)] border shadow-xl bg-[#F0F0F0] dark:bg-[#232830] border-[#888C94] dark:border-[#3D4552] text-[#1E1E1E] dark:text-slate-100`}
      >
        {/* Classic Windows 10 Paint dialog yellow/orange title bar */}
        <div
          onPointerDown={handleTitlePointerDown}
          className={`flex items-center justify-between h-8 px-3 bg-[#FFB900] dark:bg-[#D97706] text-[#1A1A1A] dark:text-[#111827] border-b border-[#D89B00] dark:border-[#B45309] select-none touch-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <span className="text-[12.5px] font-semibold tracking-tight truncate">
            {title}
          </span>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="w-6 h-6 flex items-center justify-center hover:bg-black/10 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-4 text-[12.5px]">{children}</div>
      </div>
    </div>
  );
}
