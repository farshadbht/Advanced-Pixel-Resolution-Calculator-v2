import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface PaintModalShellProps {
  title: string;
  onClose: () => void;
  widthClass?: string;
  children: React.ReactNode;
}

export function PaintModalShell({
  title,
  onClose,
  widthClass = 'w-[420px]',
  children,
}: PaintModalShellProps) {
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

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/35 dark:bg-black/55 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`${widthClass} max-w-full border shadow-xl bg-[#F0F0F0] dark:bg-[#232830] border-[#888C94] dark:border-[#3D4552] text-[#1E1E1E] dark:text-slate-100`}
      >
        {/* Classic Windows 10 Paint dialog yellow/orange title bar */}
        <div className="flex items-center justify-between h-8 px-3 bg-[#FFB900] dark:bg-[#D97706] text-[#1A1A1A] dark:text-[#111827] border-b border-[#D89B00] dark:border-[#B45309]">
          <span className="text-[12.5px] font-semibold tracking-tight truncate">
            {title}
          </span>
          <button
            type="button"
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
