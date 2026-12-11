import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ClipboardPaste,
  Copy,
  Crop,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  FolderOpen,
  Lasso,
  Maximize2,
  Minimize2,
  Moon,
  MousePointerClick,
  PaintBucket,
  Pencil,
  Pipette,
  Pentagon,
  Redo2,
  RotateCcw,
  RotateCw,
  Scaling,
  Scissors,
  Search,
  SlidersHorizontal,
  SquareDashed,
  Sun,
  Type,
  Undo2,
  Wand2,
  ZoomIn,
  ZoomOut,
  Monitor,
  Palette,
} from 'lucide-react';
import {
  ActiveModal,
  ActiveTool,
  RibbonTab,
  SelectionTool,
  ThemeMode,
} from '../types/editor';
import { CLASSIC_PAINT_PALETTE } from '../constants/palette';

interface TopRibbonProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  activeTab: RibbonTab;
  onTabChange: (tab: RibbonTab) => void;
  fileMenuOpen: boolean;
  onToggleFileMenu: () => void;
  hasCanvas: boolean;
  fileName: string;
  isDirty: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  // Clipboard
  hasClipboard: boolean;
  hasSelection: boolean;
  onPaste: () => void;
  onPasteFromFile: () => void;
  onCut: () => void;
  onCopy: () => void;
  // Selection
  activeTool: ActiveTool;
  selectedShapeTool: SelectionTool;
  transparentSelection: boolean;
  onSelectTool: (tool: ActiveTool) => void;
  onSelectShape: (shape: SelectionTool) => void;
  onSelectAll: () => void;
  onInvertSelection: () => void;
  onDeleteSelection: () => void;
  onToggleTransparentSelection: () => void;
  onOpenModal: (modal: ActiveModal) => void;
  // Image operations
  onCrop: () => void;
  onFreeHandRotate: () => void;
  onRotateRight90: () => void;
  onRotateLeft90: () => void;
  onRotate180: () => void;
  onFlipVertical: () => void;
  onFlipHorizontal: () => void;
  // Tool params
  penSize: number;
  onPenSizeChange: (size: number) => void;
  tolerance: number;
  onToleranceChange: (tol: number) => void;
  // Colors
  color1: string;
  color2: string;
  activeColorSlot: 1 | 2;
  onActiveColorSlotChange: (slot: 1 | 2) => void;
  onPickPaletteColor: (hex: string, slot?: 1 | 2) => void;
  // View
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  showRulers: boolean;
  onToggleRulers: () => void;
  showGridlines: boolean;
  onToggleGridlines: () => void;
  showStatusBar: boolean;
  onToggleStatusBar: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  showThumbnail: boolean;
  onToggleThumbnail: () => void;
}

export function TopRibbon(props: TopRibbonProps) {
  const [openDropdown, setOpenDropdown] = useState<
    null | 'paste' | 'select' | 'rotate'
  >(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocMouseDown = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setOpenDropdown(null);
      }
    };
    window.addEventListener('mousedown', onDocMouseDown);
    return () => window.removeEventListener('mousedown', onDocMouseDown);
  }, []);

  const isSelectionTool = (t: ActiveTool) =>
    t === 'rect' ||
    t === 'freeform' ||
    t === 'polygon' ||
    t === 'wand' ||
    t === 'resolution';

  const toolItems: {
    id: ActiveTool;
    label: string;
    icon: React.ReactNode;
  }[] = [
    { id: 'pencil', label: 'Pencil', icon: <Pencil className="w-4 h-4" /> },
    {
      id: 'fill',
      label: 'Fill bucket',
      icon: <PaintBucket className="w-4 h-4" />,
    },
    { id: 'text', label: 'Text', icon: <Type className="w-4 h-4" /> },
    { id: 'eraser', label: 'Eraser', icon: <Eraser className="w-4 h-4" /> },
    {
      id: 'eyedropper',
      label: 'Eyedropper',
      icon: <Pipette className="w-4 h-4" />,
    },
    {
      id: 'magnifier',
      label: 'Magnifier',
      icon: <Search className="w-4 h-4" />,
    },
  ];

  const selectShapeOptions: {
    id: SelectionTool;
    label: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'rect',
      label: 'Rectangular selection',
      icon: <SquareDashed className="w-4 h-4" />,
    },
    {
      id: 'freeform',
      label: 'Free-form selection',
      icon: <Lasso className="w-4 h-4" />,
    },
    {
      id: 'polygon',
      label: 'Polygon selection',
      icon: <Pentagon className="w-4 h-4" />,
    },
    {
      id: 'wand',
      label: 'Magic wand selection',
      icon: <Wand2 className="w-4 h-4" />,
    },
    {
      id: 'resolution',
      label: 'Select by resolution',
      icon: <SlidersHorizontal className="w-4 h-4" />,
    },
  ];

  return (
    <header
      ref={dropdownRef}
      className="select-none shrink-0 bg-[#FFFFFF] dark:bg-[#1E2229] text-[#1E1E1E] dark:text-slate-100 border-b border-[#D4D4D4] dark:border-[#343B46]"
    >
      {/* Window Quick Access & Title Strip */}
      <div className="flex items-center justify-between h-7 px-2.5 bg-[#F5F6F7] dark:bg-[#181B21] border-b border-[#E2E4E8] dark:border-[#2C323D] text-xs">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="w-4 h-4 bg-[#FFB900] dark:bg-[#D97706] border border-[#D89B00] flex items-center justify-center shrink-0">
            <span className="text-[9px] font-bold text-[#1A1A1A] leading-none">
              P
            </span>
          </div>
          <div className="flex items-center border-r border-[#D0D4DC] dark:border-[#343B46] pr-2 mr-1 gap-0.5">
            <button
              type="button"
              onClick={props.onUndo}
              disabled={!props.canUndo}
              title="Undo (Ctrl+Z)"
              className="p-1 rounded-xs hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer disabled:cursor-default"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={props.onRedo}
              disabled={!props.canRedo}
              title="Redo (Ctrl+Y)"
              className="p-1 rounded-xs hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-35 cursor-pointer disabled:cursor-default"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>
          <span className="truncate font-medium text-[#333] dark:text-slate-200">
            {props.hasCanvas
              ? `${props.fileName}${props.isDirty ? '*' : ''} - Advanced Pixel Resolution Calculator`
              : 'Advanced Pixel Resolution Calculator'}
          </span>
        </div>
        <span className="hidden sm:inline text-[11px] text-[#666] dark:text-slate-400 whitespace-nowrap shrink-0">
          Kasra Eskandari
        </span>
      </div>

      {/* Top Menu Tabs: File (Paint blue), Home, View */}
      <div className="flex items-end justify-between h-7 px-1 bg-[#FFFFFF] dark:bg-[#1E2229] border-b border-[#DCDFE4] dark:border-[#343B46]">
        <div className="flex items-end gap-0.5">
          <button
            type="button"
            onClick={() => {
              setOpenDropdown(null);
              props.onToggleFileMenu();
            }}
            className={`px-4 h-6 text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              props.fileMenuOpen
                ? 'bg-[#1464A8] dark:bg-[#1D4ED8] text-white'
                : 'bg-[#1979CA] dark:bg-[#2563EB] hover:bg-[#156BB5] dark:hover:bg-[#1D4ED8] text-white'
            }`}
          >
            File
          </button>

          <button
            type="button"
            onClick={() => {
              setOpenDropdown(null);
              if (props.fileMenuOpen) props.onToggleFileMenu();
              props.onTabChange('home');
            }}
            className={`px-4 h-6 text-[12px] border-t border-x transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              !props.fileMenuOpen && props.activeTab === 'home'
                ? 'bg-[#F5F6F7] dark:bg-[#252A33] border-[#DCDFE4] dark:border-[#343B46] text-[#1E1E1E] dark:text-white font-medium -mb-px pb-px'
                : 'bg-transparent border-transparent text-[#333] dark:text-slate-300 hover:bg-[#F3F4F6] dark:hover:bg-[#2A303B]'
            }`}
          >
            Home
          </button>

          <button
            type="button"
            onClick={() => {
              setOpenDropdown(null);
              if (props.fileMenuOpen) props.onToggleFileMenu();
              props.onTabChange('view');
            }}
            className={`px-4 h-6 text-[12px] border-t border-x transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              !props.fileMenuOpen && props.activeTab === 'view'
                ? 'bg-[#F5F6F7] dark:bg-[#252A33] border-[#DCDFE4] dark:border-[#343B46] text-[#1E1E1E] dark:text-white font-medium -mb-px pb-px'
                : 'bg-transparent border-transparent text-[#333] dark:text-slate-300 hover:bg-[#F3F4F6] dark:hover:bg-[#2A303B]'
            }`}
          >
            View
          </button>
        </div>

        <button
          type="button"
          onClick={() => props.onOpenModal('shortcutKeys')}
          title="Shortcut Keys"
          className="px-2 h-5 mb-0.5 text-[11px] text-[#555] dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
        >
          ?
        </button>
      </div>

      {/* Ribbon Content */}
      <div className="bg-[#F5F6F7] dark:bg-[#252A33] px-2 py-1.5 min-h-[94px] flex items-stretch overflow-x-auto">
        {props.activeTab === 'home' ? (
          <div className="flex items-stretch gap-1">
            {/* 1. CLIPBOARD GROUP */}
            <div className="flex flex-col justify-between pr-2.5 border-r border-[#DADCE0] dark:border-[#343B46] shrink-0">
              <div className="flex items-center gap-1 h-[66px]">
                {/* Paste with dropdown */}
                <div className="relative flex flex-col h-full">
                  <button
                    type="button"
                    onClick={props.onPaste}
                    disabled={!props.hasCanvas && !props.hasClipboard}
                    className="flex flex-col items-center justify-center px-2 pt-1 pb-0.5 rounded-xs hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] border border-transparent hover:border-[#A9D0F5] dark:hover:border-[#4B5563] disabled:opacity-40 cursor-pointer disabled:cursor-default"
                    title="Paste (Ctrl+V)"
                  >
                    <ClipboardPaste className="w-6 h-6 text-[#1979CA] dark:text-blue-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenDropdown(openDropdown === 'paste' ? null : 'paste')
                    }
                    className="flex items-center justify-center gap-0.5 px-1.5 py-0.5 text-[11px] rounded-xs hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] cursor-pointer"
                  >
                    <span>Paste</span>
                    <ChevronDown className="w-3 h-3" />
                  </button>

                  {openDropdown === 'paste' && (
                    <div className="absolute left-0 top-full mt-0.5 z-30 w-40 bg-white dark:bg-[#1E2229] border border-[#C8CED8] dark:border-[#3D4552] shadow-lg py-1 text-[12px]">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenDropdown(null);
                          props.onPaste();
                        }}
                        disabled={!props.hasClipboard}
                        className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#2F3744] disabled:opacity-40 cursor-pointer"
                      >
                        <ClipboardPaste className="w-3.5 h-3.5" />
                        <span>Paste</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenDropdown(null);
                          props.onPasteFromFile();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#2F3744] cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span>Paste from file</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Cut & Copy */}
                <div className="flex flex-col justify-center gap-1">
                  <button
                    type="button"
                    onClick={props.onCut}
                    disabled={!props.hasCanvas || !props.hasSelection}
                    className="flex items-center gap-1.5 px-2 py-1 text-[11.5px] rounded-xs hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] border border-transparent hover:border-[#A9D0F5] dark:hover:border-[#4B5563] disabled:opacity-40 cursor-pointer disabled:cursor-default whitespace-nowrap"
                    title="Cut (Ctrl+X)"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>Cut</span>
                  </button>
                  <button
                    type="button"
                    onClick={props.onCopy}
                    disabled={!props.hasCanvas || !props.hasSelection}
                    className="flex items-center gap-1.5 px-2 py-1 text-[11.5px] rounded-xs hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] border border-transparent hover:border-[#A9D0F5] dark:hover:border-[#4B5563] disabled:opacity-40 cursor-pointer disabled:cursor-default whitespace-nowrap"
                    title="Copy (Ctrl+C)"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </button>
                </div>
              </div>
              <div className="text-center text-[10.5px] text-[#666] dark:text-slate-400">
                Clipboard
              </div>
            </div>

            {/* 2. IMAGE GROUP */}
            <div className="flex flex-col justify-between px-2.5 border-r border-[#DADCE0] dark:border-[#343B46] shrink-0">
              <div className="flex items-center gap-1.5 h-[66px]">
                {/* Select with Dropdown */}
                <div className="relative flex flex-col h-full">
                  <button
                    type="button"
                    onClick={() => props.onSelectTool(props.selectedShapeTool)}
                    disabled={!props.hasCanvas}
                    className={`flex flex-col items-center justify-center px-2.5 pt-1 pb-0.5 rounded-xs border cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                      isSelectionTool(props.activeTool)
                        ? 'bg-[#CCE4F7] dark:bg-[#2D4463] border-[#6BA8DE] dark:border-[#4F83CC]'
                        : 'border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] hover:border-[#A9D0F5] dark:hover:border-[#4B5563]'
                    }`}
                  >
                    <SquareDashed className="w-6 h-6 text-[#1979CA] dark:text-blue-400" />
                  </button>
                  <button
                    type="button"
                    disabled={!props.hasCanvas}
                    onClick={() =>
                      setOpenDropdown(openDropdown === 'select' ? null : 'select')
                    }
                    className="flex items-center justify-center gap-0.5 px-1.5 py-0.5 text-[11px] rounded-xs hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] disabled:opacity-40 cursor-pointer disabled:cursor-default"
                  >
                    <span>Select</span>
                    <ChevronDown className="w-3 h-3" />
                  </button>

                  {openDropdown === 'select' && (
                    <div className="absolute left-0 top-full mt-0.5 z-30 w-56 bg-white dark:bg-[#1E2229] border border-[#C8CED8] dark:border-[#3D4552] shadow-lg py-1 text-[12px]">
                      <div className="px-3 py-1 text-[11px] font-semibold text-[#555] dark:text-slate-400 bg-[#F5F6F7] dark:bg-[#252A33] border-b border-[#E5E7EB] dark:border-[#343B46]">
                        Selection shapes
                      </div>
                      {selectShapeOptions.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setOpenDropdown(null);
                            if (item.id === 'resolution') {
                              props.onOpenModal('selectByResolution');
                            } else {
                              props.onSelectShape(item.id);
                            }
                          }}
                          className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#2F3744] cursor-pointer ${
                            props.activeTool === item.id
                              ? 'bg-[#CCE4F7] dark:bg-[#2D4463] font-medium'
                              : ''
                          }`}
                        >
                          {item.icon}
                          <span>{item.label}</span>
                        </button>
                      ))}

                      <div className="mt-1 px-3 py-1 text-[11px] font-semibold text-[#555] dark:text-slate-400 bg-[#F5F6F7] dark:bg-[#252A33] border-y border-[#E5E7EB] dark:border-[#343B46]">
                        Selection options
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenDropdown(null);
                          props.onSelectAll();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#2F3744] cursor-pointer"
                      >
                        <MousePointerClick className="w-4 h-4" />
                        <span>Select all</span>
                      </button>
                      <button
                        type="button"
                        disabled={!props.hasSelection}
                        onClick={() => {
                          setOpenDropdown(null);
                          props.onInvertSelection();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#2F3744] disabled:opacity-40 cursor-pointer"
                      >
                        <SquareDashed className="w-4 h-4" />
                        <span>Invert selection</span>
                      </button>
                      <button
                        type="button"
                        disabled={!props.hasSelection}
                        onClick={() => {
                          setOpenDropdown(null);
                          props.onDeleteSelection();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#2F3744] disabled:opacity-40 cursor-pointer"
                      >
                        <Eraser className="w-4 h-4" />
                        <span>Delete</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenDropdown(null);
                          props.onToggleTransparentSelection();
                        }}
                        className="w-full flex items-center justify-between px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#2F3744] cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <span className="w-4 h-4 inline-flex items-center justify-center border border-[#9CA3AF] text-[10px]">
                            {props.transparentSelection ? '✓' : ''}
                          </span>
                          <span>Transparent selection</span>
                        </span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Crop, Resize, Rotate */}
                <div className="flex flex-col justify-center gap-0.5">
                  <button
                    type="button"
                    onClick={props.onCrop}
                    disabled={!props.hasCanvas || !props.hasSelection}
                    className="flex items-center gap-1.5 px-2 py-0.5 text-[11.5px] rounded-xs hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] border border-transparent hover:border-[#A9D0F5] dark:hover:border-[#4B5563] disabled:opacity-40 cursor-pointer disabled:cursor-default whitespace-nowrap"
                  >
                    <Crop className="w-3.5 h-3.5" />
                    <span>Crop</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => props.onOpenModal('resize')}
                    disabled={!props.hasCanvas}
                    className="flex items-center gap-1.5 px-2 py-0.5 text-[11.5px] rounded-xs hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] border border-transparent hover:border-[#A9D0F5] dark:hover:border-[#4B5563] disabled:opacity-40 cursor-pointer disabled:cursor-default whitespace-nowrap"
                    title="Resize (Ctrl+W)"
                  >
                    <Scaling className="w-3.5 h-3.5" />
                    <span>Resize</span>
                  </button>

                  <div className="relative">
                    <button
                      type="button"
                      disabled={!props.hasCanvas}
                      onClick={() =>
                        setOpenDropdown(
                          openDropdown === 'rotate' ? null : 'rotate'
                        )
                      }
                      className="flex items-center gap-1.5 px-2 py-0.5 text-[11.5px] rounded-xs hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] border border-transparent hover:border-[#A9D0F5] dark:hover:border-[#4B5563] disabled:opacity-40 cursor-pointer disabled:cursor-default whitespace-nowrap"
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>Rotate</span>
                      <ChevronDown className="w-3 h-3" />
                    </button>

                    {openDropdown === 'rotate' && (
                      <div className="absolute left-0 top-full mt-0.5 z-30 w-48 bg-white dark:bg-[#1E2229] border border-[#C8CED8] dark:border-[#3D4552] shadow-lg py-1 text-[12px]">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenDropdown(null);
                            props.onFreeHandRotate();
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#2F3744] cursor-pointer"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                          <span>Free hand Rotation</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenDropdown(null);
                            props.onOpenModal('rotateByDegree');
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#2F3744] cursor-pointer"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          <span>Rotate by degree</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenDropdown(null);
                            props.onRotateRight90();
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#2F3744] cursor-pointer"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                          <span>Rotate right 90°</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenDropdown(null);
                            props.onRotateLeft90();
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#2F3744] cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Rotate left 90°</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenDropdown(null);
                            props.onRotate180();
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#2F3744] cursor-pointer"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                          <span>Rotate 180°</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenDropdown(null);
                            props.onFlipVertical();
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#2F3744] cursor-pointer"
                        >
                          <FlipVertical2 className="w-3.5 h-3.5" />
                          <span>Flip vertical</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setOpenDropdown(null);
                            props.onFlipHorizontal();
                          }}
                          className="w-full flex items-center gap-2.5 px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#2F3744] cursor-pointer"
                        >
                          <FlipHorizontal2 className="w-3.5 h-3.5" />
                          <span>Flip horizontal</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="text-center text-[10.5px] text-[#666] dark:text-slate-400">
                Image
              </div>
            </div>

            {/* 3. TOOLS GROUP (2x3 Grid + Pen/Eraser size & Tolerance) */}
            <div className="flex flex-col justify-between px-2.5 border-r border-[#DADCE0] dark:border-[#343B46] shrink-0">
              <div className="flex items-center gap-3 h-[66px]">
                <div className="grid grid-cols-3 grid-rows-2 gap-1">
                  {toolItems.map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => props.onSelectTool(tool.id)}
                      disabled={!props.hasCanvas}
                      title={tool.label}
                      className={`w-7 h-7 flex items-center justify-center rounded-xs border cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                        props.activeTool === tool.id
                          ? 'bg-[#CCE4F7] dark:bg-[#2D4463] border-[#6BA8DE] dark:border-[#4F83CC] text-[#0E5AA7] dark:text-blue-300'
                          : 'border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] hover:border-[#A9D0F5] dark:hover:border-[#4B5563]'
                      }`}
                    >
                      {tool.icon}
                    </button>
                  ))}
                </div>

                {/* Pen/Eraser size and Tolerance controls */}
                <div className="flex flex-col justify-center gap-1.5 text-[11.5px]">
                  <label className="flex items-center justify-between gap-2">
                    <span className="whitespace-nowrap">Pen/Eraser size</span>
                    <input
                      type="number"
                      min={1}
                      max={120}
                      value={props.penSize}
                      onChange={(e) =>
                        props.onPenSizeChange(
                          Math.max(1, Math.min(120, Number(e.target.value) || 1))
                        )
                      }
                      className="w-14 h-6 px-1.5 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#16191F] text-right font-mono-tabular text-[11.5px]"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2">
                    <span className="whitespace-nowrap">Tolerance</span>
                    <input
                      type="number"
                      min={0}
                      max={255}
                      value={props.tolerance}
                      onChange={(e) =>
                        props.onToleranceChange(
                          Math.max(0, Math.min(255, Number(e.target.value) || 0))
                        )
                      }
                      className="w-14 h-6 px-1.5 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#16191F] text-right font-mono-tabular text-[11.5px]"
                    />
                  </label>
                </div>
              </div>
              <div className="text-center text-[10.5px] text-[#666] dark:text-slate-400">
                Tools
              </div>
            </div>

            {/* 4. COLORS GROUP (Color 1, Color 2, 3x10 grid, Edit colors) */}
            <div className="flex flex-col justify-between pl-2.5 pr-1 shrink-0">
              <div className="flex items-center gap-2 h-[66px]">
                {/* Color 1 */}
                <button
                  type="button"
                  onClick={() => props.onActiveColorSlotChange(1)}
                  className={`flex flex-col items-center px-1.5 py-1 rounded-xs border cursor-pointer ${
                    props.activeColorSlot === 1
                      ? 'bg-[#CCE4F7] dark:bg-[#2D4463] border-[#6BA8DE] dark:border-[#4F83CC]'
                      : 'border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46]'
                  }`}
                >
                  <div
                    className="w-7 h-7 border border-[#7A7A7A] dark:border-slate-500 shadow-inner"
                    style={{ backgroundColor: props.color1 }}
                  />
                  <span className="text-[10.5px] leading-tight mt-0.5 text-center">
                    Color
                    <br />1
                  </span>
                </button>

                {/* Color 2 */}
                <button
                  type="button"
                  onClick={() => props.onActiveColorSlotChange(2)}
                  className={`flex flex-col items-center px-1.5 py-1 rounded-xs border cursor-pointer ${
                    props.activeColorSlot === 2
                      ? 'bg-[#CCE4F7] dark:bg-[#2D4463] border-[#6BA8DE] dark:border-[#4F83CC]'
                      : 'border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46]'
                  }`}
                >
                  <div
                    className="w-6 h-6 border border-[#7A7A7A] dark:border-slate-500 shadow-inner mt-0.5"
                    style={{ backgroundColor: props.color2 }}
                  />
                  <span className="text-[10.5px] leading-tight mt-1 text-center">
                    Color
                    <br />2
                  </span>
                </button>

                {/* Classic 3x10 MS Paint Swatch Grid */}
                <div className="grid grid-cols-10 grid-rows-3 gap-0.5 p-1 bg-white dark:bg-[#191D24] border border-[#D0D4DC] dark:border-[#343B46]">
                  {CLASSIC_PAINT_PALETTE.map((hex, idx) => (
                    <button
                      key={`${hex}-${idx}`}
                      type="button"
                      title={`${hex} (Left-click: Color ${props.activeColorSlot}, Right-click: Color 2)`}
                      onClick={() => props.onPickPaletteColor(hex)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        props.onPickPaletteColor(hex, 2);
                      }}
                      className="w-4 h-4 border border-[#9DA3AE] dark:border-[#464E5C] hover:scale-110 transition-transform cursor-pointer"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>

                {/* Edit colors */}
                <button
                  type="button"
                  onClick={() => props.onOpenModal('editColors')}
                  className="flex flex-col items-center justify-center px-2 py-1 rounded-xs border border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] hover:border-[#A9D0F5] dark:hover:border-[#4B5563] cursor-pointer"
                >
                  <Palette className="w-6 h-6 text-[#D97706] dark:text-amber-400" />
                  <span className="text-[10.5px] leading-tight mt-0.5 text-center">
                    Edit
                    <br />
                    colors
                  </span>
                </button>
              </div>
              <div className="text-center text-[10.5px] text-[#666] dark:text-slate-400">
                Colors
              </div>
            </div>
          </div>
        ) : (
          /* VIEW TAB RIBBON */
          <div className="flex items-stretch gap-1">
            {/* 1. ZOOM GROUP */}
            <div className="flex flex-col justify-between pr-3 border-r border-[#DADCE0] dark:border-[#343B46] shrink-0">
              <div className="flex items-center gap-1 h-[66px]">
                <button
                  type="button"
                  onClick={props.onZoomIn}
                  disabled={!props.hasCanvas}
                  className="flex flex-col items-center justify-center px-2.5 py-1 rounded-xs border border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] hover:border-[#A9D0F5] dark:hover:border-[#4B5563] disabled:opacity-40 cursor-pointer disabled:cursor-default"
                >
                  <ZoomIn className="w-6 h-6 text-[#1979CA] dark:text-blue-400" />
                  <span className="text-[11px] leading-tight mt-0.5 text-center">
                    Zoom
                    <br />
                    in
                  </span>
                </button>

                <button
                  type="button"
                  onClick={props.onZoomOut}
                  disabled={!props.hasCanvas}
                  className="flex flex-col items-center justify-center px-2.5 py-1 rounded-xs border border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] hover:border-[#A9D0F5] dark:hover:border-[#4B5563] disabled:opacity-40 cursor-pointer disabled:cursor-default"
                >
                  <ZoomOut className="w-6 h-6 text-[#1979CA] dark:text-blue-400" />
                  <span className="text-[11px] leading-tight mt-0.5 text-center">
                    Zoom
                    <br />
                    out
                  </span>
                </button>

                <button
                  type="button"
                  onClick={props.onZoomReset}
                  disabled={!props.hasCanvas}
                  className="flex flex-col items-center justify-center px-2.5 py-1 rounded-xs border border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] hover:border-[#A9D0F5] dark:hover:border-[#4B5563] disabled:opacity-40 cursor-pointer disabled:cursor-default"
                >
                  <div className="w-6 h-6 flex items-center justify-center font-mono-tabular text-[11px] font-bold border border-[#9CA3AF] dark:border-slate-500 bg-white dark:bg-[#191D24]">
                    1:1
                  </div>
                  <span className="text-[11px] leading-tight mt-0.5 text-center">
                    100
                    <br />%
                  </span>
                </button>
              </div>
              <div className="text-center text-[10.5px] text-[#666] dark:text-slate-400">
                Zoom
              </div>
            </div>

            {/* 2. SHOW OR HIDE GROUP */}
            <div className="flex flex-col justify-between px-3 border-r border-[#DADCE0] dark:border-[#343B46] shrink-0">
              <div className="flex flex-col justify-center gap-1 h-[66px] text-[12px]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={props.showRulers}
                    onChange={props.onToggleRulers}
                    className="accent-[#1979CA] dark:accent-blue-500"
                  />
                  <span>Rulers</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={props.showGridlines}
                    onChange={props.onToggleGridlines}
                    className="accent-[#1979CA] dark:accent-blue-500"
                  />
                  <span>Gridlines</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={props.showStatusBar}
                    onChange={props.onToggleStatusBar}
                    className="accent-[#1979CA] dark:accent-blue-500"
                  />
                  <span>Status bar</span>
                </label>
              </div>
              <div className="text-center text-[10.5px] text-[#666] dark:text-slate-400">
                Show or hide
              </div>
            </div>

            {/* 3. DISPLAY GROUP (+ Light / Dark Mode button requested by user) */}
            <div className="flex flex-col justify-between pl-3 pr-2 shrink-0">
              <div className="flex items-center gap-1.5 h-[66px]">
                <button
                  type="button"
                  onClick={props.onToggleFullscreen}
                  title="Full screen (F11)"
                  className={`flex flex-col items-center justify-center px-2.5 py-1 rounded-xs border cursor-pointer ${
                    props.isFullscreen
                      ? 'bg-[#CCE4F7] dark:bg-[#2D4463] border-[#6BA8DE] dark:border-[#4F83CC]'
                      : 'border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] hover:border-[#A9D0F5] dark:hover:border-[#4B5563]'
                  }`}
                >
                  {props.isFullscreen ? (
                    <Minimize2 className="w-6 h-6 text-[#1979CA] dark:text-blue-400" />
                  ) : (
                    <Maximize2 className="w-6 h-6 text-[#1979CA] dark:text-blue-400" />
                  )}
                  <span className="text-[11px] leading-tight mt-0.5 text-center">
                    Full
                    <br />
                    screen
                  </span>
                </button>

                <button
                  type="button"
                  onClick={props.onToggleThumbnail}
                  disabled={!props.hasCanvas}
                  className={`flex flex-col items-center justify-center px-2.5 py-1 rounded-xs border cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                    props.showThumbnail
                      ? 'bg-[#CCE4F7] dark:bg-[#2D4463] border-[#6BA8DE] dark:border-[#4F83CC]'
                      : 'border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] hover:border-[#A9D0F5] dark:hover:border-[#4B5563]'
                  }`}
                >
                  <Monitor className="w-6 h-6 text-[#1979CA] dark:text-blue-400" />
                  <span className="text-[11px] leading-tight mt-0.5 text-center">
                    Thumbnail
                  </span>
                </button>

                {/* Light / Dark Mode Switch in View Menu */}
                <button
                  type="button"
                  onClick={props.onToggleTheme}
                  title={`Switch to ${props.theme === 'light' ? 'Dark' : 'Light'} mode`}
                  className="flex flex-col items-center justify-center px-2.5 py-1 rounded-xs border border-[#D0D4DC] dark:border-[#464E5C] bg-white dark:bg-[#1E2229] hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] cursor-pointer ml-1"
                >
                  {props.theme === 'light' ? (
                    <Moon className="w-5 h-5 text-[#374151]" />
                  ) : (
                    <Sun className="w-5 h-5 text-amber-400" />
                  )}
                  <span className="text-[11px] leading-tight mt-1 text-center whitespace-nowrap">
                    {props.theme === 'light' ? 'Dark mode' : 'Light mode'}
                  </span>
                </button>
              </div>
              <div className="text-center text-[10.5px] text-[#666] dark:text-slate-400">
                Display
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
