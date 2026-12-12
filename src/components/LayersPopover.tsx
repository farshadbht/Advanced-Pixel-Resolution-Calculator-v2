import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Eye,
  EyeOff,
  Lock,
  Minus,
  Plus,
  Settings,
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
    const scale = Math.min(c.width / Math.max(1, layer.canvas.width), c.height / Math.max(1, layer.canvas.height));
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
  const [gearOpen, setGearOpen] = useState(false);

  const activeLayer =
    layers.find((l) => l.id === activeLayerId) || layers[layers.length - 1];

  // Photoshop order: top-most layer at top, base Canvas layer at bottom
  const displayLayers = [...layers].reverse();

  return (
    <div className="w-[270px] bg-[#2D3139] text-slate-100 border border-[#454C58] shadow-2xl select-none">
      {/* Header */}
      <div className="px-3 py-1.5 bg-[#23272E] border-b border-[#404652] flex items-center justify-between text-[11.5px] font-semibold">
        <span>Layers ({layers.length})</span>
        <span className="text-[10.5px] font-mono-tabular text-slate-400">
          {layers.filter((l) => l.checked).length > 0
            ? `${layers.filter((l) => l.checked).length} selected`
            : 'Single'}
        </span>
      </div>

      {/* Layer Stack List */}
      <div className="max-h-[260px] overflow-y-auto divide-y divide-[#3B404B] bg-[#343942]">
        {displayLayers.map((layer) => {
          const isActive = layer.id === activeLayerId;
          return (
            <div
              key={layer.id}
              onClick={() => onSelectLayer(layer.id)}
              className={`flex items-center gap-1.5 px-2 py-1.5 cursor-pointer transition-colors ${
                isActive ? 'bg-[#465A76]' : 'hover:bg-[#3E444F]'
              }`}
            >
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

      {/* Bottom Action Bar (+, -, Gear menu) */}
      <div className="relative flex items-center justify-between px-2 py-1.5 bg-[#1E2228] border-t border-[#404652]">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onNewLayer}
            title="New layer"
            className="w-7 h-6 flex items-center justify-center border border-[#454C58] bg-[#2B303A] hover:bg-[#3A414E] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDeleteLayer}
            disabled={layers.length <= 1}
            title="Delete active layer"
            className="w-7 h-6 flex items-center justify-center border border-[#454C58] bg-[#2B303A] hover:bg-[#3A414E] disabled:opacity-40 cursor-pointer disabled:cursor-default"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setGearOpen((v) => !v)}
          className="flex items-center gap-1 px-2 h-6 border border-[#454C58] bg-[#2B303A] hover:bg-[#3A414E] cursor-pointer"
        >
          <Settings className="w-3.5 h-3.5" />
          <ChevronDown className="w-3 h-3" />
        </button>

        {gearOpen && (
          <div className="absolute right-1 top-full mt-1 z-50 w-44 bg-white dark:bg-[#1E2229] text-[#1E1E1E] dark:text-slate-100 border border-[#9DA3AE] dark:border-[#3D4552] shadow-xl py-1 text-[12px]">
            <button
              type="button"
              onClick={() => {
                setGearOpen(false);
                onNewLayer();
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] cursor-pointer"
            >
              New layer
            </button>
            <button
              type="button"
              onClick={() => {
                setGearOpen(false);
                onDuplicateLayer();
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] cursor-pointer"
            >
              Duplicate layer
            </button>
            <button
              type="button"
              onClick={() => {
                setGearOpen(false);
                onCopyLayer();
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] cursor-pointer"
            >
              Copy layer
            </button>
            <button
              type="button"
              disabled={!hasCopiedLayer}
              onClick={() => {
                setGearOpen(false);
                onPasteLayer();
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] disabled:opacity-40 cursor-pointer"
            >
              Paste Layer
            </button>
            <div className="my-1 border-t border-[#E5E7EB] dark:border-[#343B46]" />
            <button
              type="button"
              onClick={() => {
                setGearOpen(false);
                onMergeSelected();
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] cursor-pointer"
            >
              Merge Selected
            </button>
            <button
              type="button"
              onClick={() => {
                setGearOpen(false);
                onMergeVisible();
              }}
              className="w-full px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] cursor-pointer"
            >
              Merge Visible
            </button>
            <button
              type="button"
              disabled={layers.length <= 1}
              onClick={() => {
                setGearOpen(false);
                onDeleteLayer();
              }}
              className="w-full px-3 py-1.5 text-left text-red-600 dark:text-red-400 hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] disabled:opacity-40 cursor-pointer"
            >
              Delete Layer
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
