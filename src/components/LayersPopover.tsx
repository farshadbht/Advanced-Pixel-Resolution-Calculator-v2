import React, { useEffect, useRef, useState } from 'react';
import {
  ClipboardPaste,
  Copy,
  CopyPlus,
  Eye,
  EyeOff,
  GripVertical,
  Lock,
  Plus,
  Trash2,
  Unlock,
} from 'lucide-react';
import { BlendMode, EditorLayer } from '../types/editor';

interface LayersPopoverProps {
  layers: EditorLayer[];
  activeLayerId: string;
  revision: number;
  hasCopiedLayer: boolean;
  onSelectLayer: (id: string) => void;
  onToggleChecked: (id: string) => void;
  onToggleLock: (id: string) => void;
  onToggleVisible: (id: string) => void;
  onRenameLayer: (id: string, name: string) => void;
  onChangeBlendMode: (id: string, blendMode: BlendMode) => void;
  onChangeOpacity: (id: string, opacity: number) => void;
  onReorderLayer: (fromLayerId: string, toBottomIndex: number) => void;
  onNewLayer: () => void;
  onDeleteLayer: () => void;
  onDuplicateLayer: () => void;
  onCopyLayer: () => void;
  onPasteLayer: () => void;
  onMergeSelected: () => void;
  onMergeVisible: () => void;
  onClose: () => void;
}

const BLEND_MODES: { value: BlendMode; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'darken', label: 'Darken' },
  { value: 'lighten', label: 'Lighten' },
  { value: 'difference', label: 'Difference' },
  { value: 'exclusion', label: 'Exclusion' },
];

function LayerThumbnail({ layer, revision }: { layer: EditorLayer; revision: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    const scale = Math.min(
      c.width / Math.max(1, layer.canvas.width),
      c.height / Math.max(1, layer.canvas.height)
    );
    const dw = Math.max(1, layer.canvas.width * scale);
    const dh = Math.max(1, layer.canvas.height * scale);
    ctx.drawImage(layer.canvas, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
  }, [layer.canvas, layer.width, layer.height, revision]);

  return (
    <canvas
      ref={ref}
      width={28}
      height={28}
      className="w-7 h-7 border border-[#9DA3AE] dark:border-[#464E5C] checkerboard-bg shrink-0"
    />
  );
}

function MergeSelectedIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="w-3.5 h-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="7" height="7" rx="1" />
      <rect x="7" y="7" width="7" height="7" rx="1" />
      <path d="M5 11.5h2M11 4.5v2" />
    </svg>
  );
}

function MergeVisibleIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      className="w-3.5 h-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 5.5L8 2.5l6 3-6 3-6-3z" />
      <path d="M2 8.5l6 3 6-3" />
      <path d="M8 10.5v3.5m0 0l-1.8-1.6M8 14l1.8-1.6" />
    </svg>
  );
}

export function LayersPopover({
  layers,
  activeLayerId,
  revision,
  hasCopiedLayer,
  onSelectLayer,
  onToggleChecked,
  onToggleLock,
  onToggleVisible,
  onRenameLayer,
  onChangeBlendMode,
  onChangeOpacity,
  onReorderLayer,
  onNewLayer,
  onDeleteLayer,
  onDuplicateLayer,
  onCopyLayer,
  onPasteLayer,
  onMergeSelected,
  onMergeVisible,
}: LayersPopoverProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [draggedLayerId, setDraggedLayerId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    dispIdx: number;
    position: 'above' | 'below';
  } | null>(null);

  const activeLayer =
    layers.find((l) => l.id === activeLayerId) || layers[layers.length - 1];

  // Photoshop order: top-most layer at top, lowest layer at bottom
  const displayLayers = [...layers].reverse();

  const handleRowDrop = (e: React.DragEvent, fallbackDispIdx: number) => {
    e.preventDefault();
    const sourceId = draggedLayerId || e.dataTransfer.getData('text/plain');
    if (!sourceId) {
      setDraggedLayerId(null);
      setDropTarget(null);
      return;
    }

    const activeDrop = dropTarget || { dispIdx: fallbackDispIdx, position: 'above' as const };
    const dispInsertSlot =
      activeDrop.position === 'above' ? activeDrop.dispIdx : activeDrop.dispIdx + 1;
    const draggedDispIdx = displayLayers.findIndex((l) => l.id === sourceId);

    if (draggedDispIdx >= 0) {
      const adjustedDispSlot =
        draggedDispIdx < dispInsertSlot ? dispInsertSlot - 1 : dispInsertSlot;
      if (adjustedDispSlot !== draggedDispIdx) {
        const targetBottomIndex = layers.length - 1 - adjustedDispSlot;
        onReorderLayer(sourceId, targetBottomIndex);
      }
    }

    setDraggedLayerId(null);
    setDropTarget(null);
  };

  return (
    <div className="w-[276px] bg-[#2D3139] text-slate-100 border border-[#454C58] shadow-2xl select-none">
      {/* Header */}
      <div className="px-3 py-1.5 bg-[#23272E] border-b border-[#404652] flex items-center justify-between text-[11.5px] font-semibold">
        <span>Layers ({layers.length})</span>
        <span className="text-[10.5px] font-mono-tabular text-slate-400">
          {layers.filter((l) => l.checked).length > 0
            ? `${layers.filter((l) => l.checked).length} selected`
            : 'Drag to reorder'}
        </span>
      </div>

      {/* Layer Stack List (Drag-to-reorder across all layers) */}
      <div
        className="max-h-[260px] overflow-y-auto divide-y divide-[#3B404B] bg-[#343942]"
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setDropTarget(null);
          }
        }}
      >
        {displayLayers.map((layer, dispIdx) => {
          const isActive = layer.id === activeLayerId;
          const isBeingDragged = draggedLayerId === layer.id;
          const showTopBar =
            dropTarget &&
            dropTarget.dispIdx === dispIdx &&
            dropTarget.position === 'above' &&
            !isBeingDragged;
          const showBottomBar =
            dropTarget &&
            dropTarget.dispIdx === dispIdx &&
            dropTarget.position === 'below' &&
            !isBeingDragged;

          return (
            <div
              key={layer.id}
              draggable={editingId !== layer.id}
              onDragStart={(e) => {
                setDraggedLayerId(layer.id);
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', layer.id);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                const rect = e.currentTarget.getBoundingClientRect();
                const position =
                  e.clientY - rect.top < rect.height / 2 ? 'above' : 'below';
                setDropTarget({ dispIdx, position });
              }}
              onDrop={(e) => handleRowDrop(e, dispIdx)}
              onDragEnd={() => {
                setDraggedLayerId(null);
                setDropTarget(null);
              }}
              onClick={() => onSelectLayer(layer.id)}
              className={`relative flex items-center gap-1.5 px-1.5 py-1.5 cursor-pointer transition-colors ${
                isActive ? 'bg-[#465A76]' : 'hover:bg-[#3E444F]'
              } ${isBeingDragged ? 'opacity-45' : ''}`}
            >
              {showTopBar && (
                <div className="pointer-events-none absolute top-0 left-0 right-0 h-0.5 bg-[#60A5FA] z-20">
                  <span className="absolute -left-0.5 -top-1 w-2 h-2 rounded-full bg-[#60A5FA]" />
                </div>
              )}
              {showBottomBar && (
                <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-0.5 bg-[#60A5FA] z-20">
                  <span className="absolute -left-0.5 -top-1 w-2 h-2 rounded-full bg-[#60A5FA]" />
                </div>
              )}

              <span
                title="Drag to reorder layer"
                className="text-slate-400 hover:text-slate-200 cursor-grab active:cursor-grabbing shrink-0"
              >
                <GripVertical className="w-3.5 h-3.5" />
              </span>

              <input
                type="checkbox"
                checked={layer.checked}
                onClick={(e) => e.stopPropagation()}
                onChange={() => onToggleChecked(layer.id)}
                title="Multi-select layer for group move/resize/rotate or merge"
                className="accent-[#3B82F6] shrink-0 cursor-pointer"
              />

              <LayerThumbnail layer={layer} revision={revision} />

              <div className="flex-1 min-w-0">
                {editingId === layer.id ? (
                  <input
                    autoFocus
                    value={editValue}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setEditValue(e.target.value)}
                    onBlur={() => {
                      if (editValue.trim()) onRenameLayer(layer.id, editValue.trim());
                      setEditingId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        if (editValue.trim()) onRenameLayer(layer.id, editValue.trim());
                        setEditingId(null);
                      } else if (e.key === 'Escape') {
                        setEditingId(null);
                      }
                    }}
                    className="w-full h-5 px-1 text-[11.5px] bg-[#1E2229] border border-[#60A5FA] text-white outline-none"
                  />
                ) : (
                  <div
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      setEditingId(layer.id);
                      setEditValue(layer.name);
                    }}
                    title="Double-click to rename layer"
                    className="truncate text-[12px] font-medium"
                  >
                    {layer.name}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleLock(layer.id);
                }}
                title={layer.locked ? 'Unlock layer' : 'Lock layer'}
                className={`p-1 rounded-xs hover:bg-black/25 cursor-pointer ${
                  layer.locked ? 'text-amber-300' : 'text-slate-400'
                }`}
              >
                {layer.locked ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <Unlock className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleVisible(layer.id);
                }}
                title={layer.visible ? 'Hide layer' : 'Show layer'}
                className={`p-1 rounded-xs hover:bg-black/25 cursor-pointer ${
                  layer.visible ? 'text-slate-100' : 'text-slate-500'
                }`}
              >
                {layer.visible ? (
                  <Eye className="w-3.5 h-3.5" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          );
        })}
      </div>

      {/* Blending & Opacity Controls */}
      {activeLayer && (
        <div className="p-2.5 space-y-2 bg-[#252930] border-t border-[#404652] text-[11.5px]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-300">Blending</span>
            <select
              value={activeLayer.blendMode}
              onChange={(e) =>
                onChangeBlendMode(activeLayer.id, e.target.value as BlendMode)
              }
              className="w-32 h-6 px-1.5 bg-[#1B1E24] border border-[#4B5563] text-slate-100"
            >
              {BLEND_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-slate-300">Opacity</span>
              <span className="font-mono-tabular text-slate-200">
                {Math.round(activeLayer.opacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(activeLayer.opacity * 100)}
              onChange={(e) =>
                onChangeOpacity(activeLayer.id, Number(e.target.value) / 100)
              }
              className="w-full h-1.5 accent-[#3B82F6] cursor-pointer"
            />
          </div>
        </div>
      )}

      {/* Bottom Icon-Only Action Bar (No Gear Dropdown) */}
      <div className="flex items-center justify-between px-2 py-1.5 bg-[#1E2228] border-t border-[#404652]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onNewLayer}
            title="New layer"
            aria-label="New layer"
            className="w-7 h-6 flex items-center justify-center border border-[#454C58] bg-[#2B303A] hover:bg-[#3A414E] text-slate-100 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onDeleteLayer}
            disabled={layers.length <= 1}
            title="Delete layer"
            aria-label="Delete layer"
            className="w-7 h-6 flex items-center justify-center border border-[#454C58] bg-[#2B303A] hover:bg-[#4B2328] text-red-400 hover:text-red-300 disabled:opacity-40 cursor-pointer disabled:cursor-default"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onDuplicateLayer}
            title="Duplicate layer"
            aria-label="Duplicate layer"
            className="w-7 h-6 flex items-center justify-center border border-[#454C58] bg-[#2B303A] hover:bg-[#3A414E] text-slate-200 cursor-pointer"
          >
            <CopyPlus className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onCopyLayer}
            title="Copy layer"
            aria-label="Copy layer"
            className="w-7 h-6 flex items-center justify-center border border-[#454C58] bg-[#2B303A] hover:bg-[#3A414E] text-slate-200 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onPasteLayer}
            disabled={!hasCopiedLayer}
            title="Paste layer"
            aria-label="Paste layer"
            className="w-7 h-6 flex items-center justify-center border border-[#454C58] bg-[#2B303A] hover:bg-[#3A414E] text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-default"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onMergeSelected}
            disabled={layers.length < 2}
            title="Merge selected layers"
            aria-label="Merge selected layers"
            className="w-7 h-6 flex items-center justify-center border border-[#454C58] bg-[#2B303A] hover:bg-[#3A414E] text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-default"
          >
            <MergeSelectedIcon />
          </button>

          <button
            type="button"
            onClick={onMergeVisible}
            disabled={layers.filter((l) => l.visible).length < 2}
            title="Merge visible layers"
            aria-label="Merge visible layers"
            className="w-7 h-6 flex items-center justify-center border border-[#454C58] bg-[#2B303A] hover:bg-[#3A414E] text-slate-200 disabled:opacity-40 cursor-pointer disabled:cursor-default"
          >
            <MergeVisibleIcon />
          </button>
        </div>
      </div>
    </div>
  );
}
