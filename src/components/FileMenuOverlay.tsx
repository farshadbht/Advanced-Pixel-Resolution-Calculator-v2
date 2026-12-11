import React, { useState } from 'react';
import {
  Calculator,
  ChevronRight,
  FileImage,
  FilePlus2,
  FolderOpen,
  Info,
  Save,
  Settings2,
} from 'lucide-react';
import { ExportFormat, RecentPicture } from '../types/editor';

interface FileMenuOverlayProps {
  hasCanvas: boolean;
  recentPictures: RecentPicture[];
  onClose: () => void;
  onNew: () => void;
  onOpen: () => void;
  onSave: () => void;
  onExport: (format: ExportFormat) => void;
  onOpenCanvasProperties: () => void;
  onOpenResolutionCalculator: () => void;
  onOpenShortcutKeys: () => void;
  onOpenRecent: (item: RecentPicture) => void;
}

const EXPORT_FORMATS: { format: ExportFormat; label: string; desc: string }[] = [
  { format: 'png', label: 'PNG picture', desc: 'Lossless high-quality raster' },
  { format: 'jpeg', label: 'JPEG picture', desc: 'Compressed photo format' },
  { format: 'webp', label: 'WEBP picture', desc: 'Modern compact web image' },
  { format: 'bmp', label: 'BMP picture', desc: 'Uncompressed Windows bitmap' },
];

export function FileMenuOverlay({
  hasCanvas,
  recentPictures,
  onClose,
  onNew,
  onOpen,
  onSave,
  onExport,
  onOpenCanvasProperties,
  onOpenResolutionCalculator,
  onOpenShortcutKeys,
  onOpenRecent,
}: FileMenuOverlayProps) {
  const [exportHover, setExportHover] = useState(false);

  return (
    <div
      className="fixed inset-0 z-30"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="absolute left-1 top-[55px] flex w-[470px] max-w-[calc(100vw-16px)] bg-white dark:bg-[#1E2229] border border-[#9DA3AE] dark:border-[#3D4552] shadow-2xl text-[#1E1E1E] dark:text-slate-100">
        {/* Left Vertical File Menu List */}
        <div className="w-[210px] py-1.5 bg-[#F5F6F7] dark:bg-[#252A33] border-r border-[#DCDFE4] dark:border-[#343B46] flex flex-col">
          <button
            type="button"
            onClick={() => {
              onClose();
              onNew();
            }}
            className="flex items-center gap-3 px-3.5 py-2.5 text-left text-[12.5px] hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] cursor-pointer"
          >
            <FilePlus2 className="w-5 h-5 text-[#1979CA] dark:text-blue-400 shrink-0" />
            <span>New</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpen();
            }}
            className="flex items-center gap-3 px-3.5 py-2.5 text-left text-[12.5px] hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] cursor-pointer"
          >
            <FolderOpen className="w-5 h-5 text-[#D97706] dark:text-amber-400 shrink-0" />
            <span>Open</span>
          </button>

          <button
            type="button"
            disabled={!hasCanvas}
            onClick={() => {
              onClose();
              onSave();
            }}
            className="flex items-center gap-3 px-3.5 py-2.5 text-left text-[12.5px] hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] disabled:opacity-40 cursor-pointer disabled:cursor-default"
          >
            <Save className="w-5 h-5 text-[#1979CA] dark:text-blue-400 shrink-0" />
            <span>Save</span>
          </button>

          {/* Export file with submenu */}
          <div
            className="relative"
            onMouseEnter={() => hasCanvas && setExportHover(true)}
            onMouseLeave={() => setExportHover(false)}
          >
            <button
              type="button"
              disabled={!hasCanvas}
              onClick={() => hasCanvas && setExportHover((v) => !v)}
              className="w-full flex items-center justify-between px-3.5 py-2.5 text-left text-[12.5px] hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] disabled:opacity-40 cursor-pointer disabled:cursor-default"
            >
              <span className="flex items-center gap-3">
                <FileImage className="w-5 h-5 text-[#16A34A] dark:text-emerald-400 shrink-0" />
                <span>Export file</span>
              </span>
              <ChevronRight className="w-4 h-4 opacity-70" />
            </button>

            {exportHover && hasCanvas && (
              <div className="absolute left-full top-0 z-40 w-60 bg-white dark:bg-[#1E2229] border border-[#9DA3AE] dark:border-[#3D4552] shadow-xl py-1">
                <div className="px-3 py-1.5 text-[11px] font-semibold text-[#555] dark:text-slate-400 border-b border-[#E5E7EB] dark:border-[#343B46]">
                  Non-destructive export
                </div>
                {EXPORT_FORMATS.map((item) => (
                  <button
                    key={item.format}
                    type="button"
                    onClick={() => {
                      onClose();
                      onExport(item.format);
                    }}
                    className="w-full flex flex-col px-3 py-2 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] cursor-pointer"
                  >
                    <span className="text-[12.5px] font-medium">
                      {item.label}
                    </span>
                    <span className="text-[11px] text-[#666] dark:text-slate-400">
                      {item.desc}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="my-1 border-t border-[#DCDFE4] dark:border-[#343B46]" />

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenCanvasProperties();
            }}
            className="flex items-center gap-3 px-3.5 py-2.5 text-left text-[12.5px] hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] cursor-pointer"
          >
            <Settings2 className="w-5 h-5 text-[#6366F1] dark:text-indigo-400 shrink-0" />
            <span>Canvas Properties</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenResolutionCalculator();
            }}
            className="flex items-center gap-3 px-3.5 py-2.5 text-left text-[12.5px] hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] cursor-pointer"
          >
            <Calculator className="w-5 h-5 text-[#DC2626] dark:text-rose-400 shrink-0" />
            <span>Resolution Calculator</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenShortcutKeys();
            }}
            className="flex items-center gap-3 px-3.5 py-2.5 text-left text-[12.5px] hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] cursor-pointer"
          >
            <Info className="w-5 h-5 text-[#1979CA] dark:text-blue-400 shrink-0" />
            <span>Shortcut Keys</span>
          </button>
        </div>

        {/* Right Panel: Recent pictures (1 through 7) */}
        <div className="flex-1 p-3 bg-white dark:bg-[#1E2229] flex flex-col">
          <div className="pb-1.5 mb-2 border-b border-[#DCDFE4] dark:border-[#343B46] text-[12px] font-semibold text-[#1979CA] dark:text-blue-400">
            Recent pictures
          </div>

          <ol className="flex flex-col gap-1 flex-1">
            {Array.from({ length: 7 }).map((_, index) => {
              const item = recentPictures[index];
              const rowNumber = index + 1;
              if (!item) {
                return (
                  <li
                    key={rowNumber}
                    className="flex items-center gap-2.5 px-2 py-1.5 text-[12px] text-[#9CA3AF] dark:text-slate-600"
                  >
                    <span className="w-4 font-mono-tabular underline">
                      {rowNumber}
                    </span>
                    <span className="italic">Empty slot</span>
                  </li>
                );
              }

              return (
                <li key={`${rowNumber}-${item.fileName}`}>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenRecent(item);
                    }}
                    title={item.filePath || item.fileName}
                    className="w-full flex items-center gap-2.5 px-2 py-1.5 text-left text-[12px] hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] rounded-xs cursor-pointer"
                  >
                    <span className="w-4 font-mono-tabular underline shrink-0 text-[#555] dark:text-slate-400">
                      {rowNumber}
                    </span>
                    <span className="truncate">{item.fileName}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}
