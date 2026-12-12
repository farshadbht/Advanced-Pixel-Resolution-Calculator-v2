import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface FloatingPortalMenuProps {
  anchorEl: HTMLElement | null;
  onClose: () => void;
  children: React.ReactNode;
  minWidth?: number;
  alignRight?: boolean;
}

export function FloatingPortalMenu({
  anchorEl,
  onClose,
  children,
  minWidth = 180,
  alignRight = false,
}: FloatingPortalMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number }>({
    top: -9999,
    left: -9999,
  });

  useEffect(() => {
    if (!anchorEl) return;
    const updatePosition = () => {
      const rect = anchorEl.getBoundingClientRect();
      const menuW = menuRef.current?.offsetWidth || minWidth;
      const menuH = menuRef.current?.offsetHeight || 220;

      let left = alignRight ? rect.right - menuW : rect.left;
      left = Math.max(8, Math.min(window.innerWidth - menuW - 8, left));

      let top = rect.bottom + 2;
      if (top + menuH > window.innerHeight - 8) {
        top = Math.max(8, window.innerHeight - menuH - 8);
      }
      setPos({ top, left });
    };

    updatePosition();
    const raf = requestAnimationFrame(updatePosition);
    window.addEventListener('resize', updatePosition);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', updatePosition);
    };
  }, [anchorEl, minWidth, alignRight]);

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        anchorEl &&
        !anchorEl.contains(target)
      ) {
        onClose();
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [anchorEl, onClose]);

  if (!anchorEl) return null;

  return createPortal(
    <div
      ref={menuRef}
      style={{ top: `${pos.top}px`, left: `${pos.left}px` }}
      className="fixed z-50 bg-white dark:bg-[#1E2229] border border-[#9DA3AE] dark:border-[#3D4552] shadow-xl text-[#1E1E1E] dark:text-slate-100 text-[12px]"
    >
      {children}
    </div>,
    document.body
  );
}
