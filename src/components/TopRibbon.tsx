import React, { useRef, useState } from 'react';
import {
  Bold,
  Brush,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  Copy,
  Crop,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  FolderOpen,
  Hand,
  ImagePlus,
  Italic,
  Lasso,
  Layers,
  Maximize2,
  Minimize2,
  Monitor,
  Moon,
  MousePointerClick,
  Move,
  PaintBucket,
  Paintbrush,
  Palette,
  Pencil,
  Pentagon,
  Pipette,
  Redo2,
  RotateCcw,
  RotateCw,
  Scaling,
  Scissors,
  Search,
  Shapes,
  SlidersHorizontal,
  SquareDashed,
  Strikethrough,
  Sun,
  Type,
  Underline,
  Undo2,
  Wand2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ActiveModal,
  ActiveTool,
  BlendMode,
  BrushType,
  ColorMode,
  EditorLayer,
  RibbonTab,
  SelectionTool,
  TextMeta,
  TextureStyle,
  ThemeMode,
} from '../types/editor';
import {
  BW_PATTERN_SWATCHES,
  CLASSIC_PAINT_PALETTE,
  getBwPatternCssBackground,
  getPatternScaleFromPenSize,
} from '../constants/palette';
import { BRUSH_OPTIONS } from '../utils/brushEngine';
import {
  SHAPE_CATEGORIES,
  SHAPES_CATALOG,
  ShapeCategory,
  TEXTURE_STYLE_OPTIONS,
} from '../utils/shapesCatalog';
import { FloatingPortalMenu } from './FloatingPortalMenu';
import { LayersPopover } from './LayersPopover';

interface TopRibbonProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  activeTab: RibbonTab;
  onTabChange: (tab: RibbonTab) => void;
  showTextTab: boolean;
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
  // Tool params & Brushes & Shapes
  penSize: number;
  onPenSizeChange: (size: number) => void;
  tolerance: number;
  onToleranceChange: (tol: number) => void;
  activeBrush: BrushType;
  onSelectBrush: (brush: BrushType) => void;
  activeShapeId: string;
  onPickShape: (shapeId: string) => void;
  outlineStyle: TextureStyle;
  onOutlineStyleChange: (style: TextureStyle) => void;
  fillStyle: TextureStyle;
  onFillStyleChange: (style: TextureStyle) => void;
  // Colors & B&W Mode
  colorMode: ColorMode;
  color1: string;
  color2: string;
  activeColorSlot: 1 | 2;
  onActiveColorSlotChange: (slot: 1 | 2) => void;
  onPickPaletteColor: (val: string, slot?: 1 | 2) => void;
  // Picture & Layers
  onLoadPictureLayer: () => void;
  layers: EditorLayer[];
  activeLayerId: string;
  revision: number;
  hasCopiedLayer: boolean;
  onSelectLayer: (id: string) => void;
  onToggleLayerChecked: (id: string) => void;
  onToggleLayerLock: (id: string) => void;
  onToggleLayerVisible: (id: string) => void;
  onRenameLayer: (id: string, name: string) => void;
  onChangeLayerBlendMode: (id: string, blend: BlendMode) => void;
  onChangeLayerOpacity: (id: string, opacity: number) => void;
  onReorderLayer: (fromLayerId: string, toBottomIndex: number) => void;
  onNewLayer: () => void;
  onDeleteLayer: () => void;
  onDuplicateLayer: () => void;
  onCopyLayer: () => void;
  onPasteLayer: () => void;
  onMergeSelectedLayers: () => void;
  onMergeVisibleLayers: () => void;
  // Text formatting
  textStyle: Omit<TextMeta, 'content' | 'color1' | 'color2'>;
  onChangeTextStyle: (
    patch: Partial<Omit<TextMeta, 'content' | 'color1' | 'color2'>>
  ) => void;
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

type DropdownKind =
  | null
  | 'paste'
  | 'select'
  | 'rotate'
  | 'brushes'
  | 'shapes'
  | 'outline'
  | 'fill'
  | 'layers';

const FONT_FAMILIES = [
  'Calibri',
  'Arial',
  'Segoe UI',
  'Plus Jakarta Sans',
  'Times New Roman',
  'Georgia',
  'Verdana',
  'Consolas',
  'Impact',
];

const FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36, 48, 72, 96, 144];

export function TopRibbon(props: TopRibbonProps) {
  const [openDropdown, setOpenDropdown] = useState<DropdownKind>(null);
  const [collapsedCategories, setCollapsedCategories] = useState<
    Record<string, boolean>
  >({});

  const pasteBtnRef = useRef<HTMLButtonElement>(null);
  const selectBtnRef = useRef<HTMLButtonElement>(null);
  const rotateBtnRef = useRef<HTMLButtonElement>(null);
  const brushesBtnRef = useRef<HTMLButtonElement>(null);
  const shapesBtnRef = useRef<HTMLButtonElement>(null);
  const outlineBtnRef = useRef<HTMLButtonElement>(null);
  const fillBtnRef = useRef<HTMLButtonElement>(null);
  const layersBtnRef = useRef<HTMLButtonElement>(null);

  const toggleMenu = (kind: Exclude<DropdownKind, null>) => {
    setOpenDropdown((prev) => (prev === kind ? null : kind));
  };

  const isSelectionTool = (t: ActiveTool) =>
    t === 'rect' ||
    t === 'freeform' ||
    t === 'polygon' ||
    t === 'wand' ||
    t === 'resolution';

  const toolItems: { id: ActiveTool; label: string; icon: React.ReactNode }[] = [
    { id: 'pan', label: 'Pan / Hand', icon: <Hand className="w-4 h-4" /> },
    { id: 'pencil', label: 'Pencil', icon: <Pencil className="w-4 h-4" /> },
    { id: 'fill', label: 'Fill bucket', icon: <PaintBucket className="w-4 h-4" /> },
    { id: 'text', label: 'Text', icon: <Type className="w-4 h-4" /> },
    { id: 'eraser', label: 'Eraser', icon: <Eraser className="w-4 h-4" /> },
    { id: 'eyedropper', label: 'Eyedropper', icon: <Pipette className="w-4 h-4" /> },
    { id: 'magnifier', label: 'Magnifier', icon: <Search className="w-4 h-4" /> },
  ];

  const selectShapeOptions: {
    id: SelectionTool;
    label: string;
    icon: React.ReactNode;
  }[] = [
    { id: 'rect', label: 'Rectangular selection', icon: <SquareDashed className="w-4 h-4" /> },
    { id: 'freeform', label: 'Free-form selection', icon: <Lasso className="w-4 h-4" /> },
    { id: 'polygon', label: 'Polygon selection', icon: <Pentagon className="w-4 h-4" /> },
    { id: 'wand', label: 'Magic wand selection', icon: <Wand2 className="w-4 h-4" /> },
    { id: 'resolution', label: 'Select by resolution', icon: <SlidersHorizontal className="w-4 h-4" /> },
  ];

  const patternScale = getPatternScaleFromPenSize(props.penSize);

  const renderSwatchStyle = (val: string): React.CSSProperties => {
    if (val.startsWith('pattern:')) {
      return {
        backgroundImage: getBwPatternCssBackground(val, patternScale),
        backgroundRepeat: 'repeat',
        imageRendering: 'pixelated',
      };
    }
    return { backgroundColor: val };
  };

  const renderColorsGroup = () => (
    <div className="flex flex-col justify-between px-2.5 border-r border-[#DADCE0] dark:border-[#343B46] shrink-0">
      <div className="flex items-center gap-2 h-[66px]">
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
            style={renderSwatchStyle(props.color1)}
          />
          <span className="text-[10.5px] leading-tight mt-0.5 text-center">
            Color
            <br />1
          </span>
        </button>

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
            style={renderSwatchStyle(props.color2)}
          />
          <span className="text-[10.5px] leading-tight mt-1 text-center">
            Color
            <br />2
          </span>
        </button>

        {props.colorMode === 'Black and white' ? (
          /* Classic Black & White MS Paint pattern/dithered halftone swatch grid */
          <div className="grid grid-cols-10 grid-rows-3 gap-0.5 p-1 bg-white dark:bg-[#191D24] border border-[#D0D4DC] dark:border-[#343B46]">
            {BW_PATTERN_SWATCHES.map((pat) => (
              <button
                key={pat.id}
                type="button"
                title={`${pat.label} (Left-click: Color ${props.activeColorSlot}, Right-click: Color 2)`}
                onClick={() => props.onPickPaletteColor(pat.id)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  props.onPickPaletteColor(pat.id, 2);
                }}
                className="w-4 h-4 border border-[#9DA3AE] dark:border-[#464E5C] hover:scale-110 transition-transform cursor-pointer"
                style={renderSwatchStyle(pat.id)}
              />
            ))}
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={`empty-bw-${i}`}
                className="w-4 h-4 border border-[#E5E7EB] dark:border-[#2E3540] bg-[#F9FAFB] dark:bg-[#14171D]"
              />
            ))}
          </div>
        ) : (
          /* Classic 3x10 Color Swatch Grid */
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
        )}

        {props.colorMode !== 'Black and white' && (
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
        )}
      </div>
      <div className="text-center text-[10.5px] text-[#666] dark:text-slate-400">
        Colors
      </div>
    </div>
  );

  const renderClipboardGroup = () => (
    <div className="flex flex-col justify-between pr-2.5 border-r border-[#DADCE0] dark:border-[#343B46] shrink-0">
      <div className="flex items-center gap-1 h-[66px]">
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
            ref={pasteBtnRef}
            type="button"
            onClick={() => toggleMenu('paste')}
            className="flex items-center justify-center gap-0.5 px-1.5 py-0.5 text-[11px] rounded-xs hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] cursor-pointer"
          >
            <span>Paste</span>
            <ChevronDown className="w-3 h-3" />
          </button>
        </div>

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
  );

  const activeCategoryShapes = (cat: ShapeCategory) =>
    SHAPES_CATALOG.filter((s) => s.category === cat);

  return (
    <header className="select-none shrink-0 bg-[#FFFFFF] dark:bg-[#1E2229] text-[#1E1E1E] dark:text-slate-100 border-b border-[#D4D4D4] dark:border-[#343B46] relative z-20">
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

      {/* Top Menu Tabs: File, Home, View, and Contextual Text */}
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

          {props.showTextTab && (
            <button
              type="button"
              onClick={() => {
                setOpenDropdown(null);
                if (props.fileMenuOpen) props.onToggleFileMenu();
                props.onTabChange('text');
              }}
              className={`px-4 h-6 text-[12px] border-t border-x transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                !props.fileMenuOpen && props.activeTab === 'text'
                  ? 'bg-[#F5F6F7] dark:bg-[#252A33] border-[#DCDFE4] dark:border-[#343B46] text-[#1979CA] dark:text-blue-400 font-semibold -mb-px pb-px'
                  : 'bg-[#EEF5FD] dark:bg-[#1E2B3E] border-transparent text-[#1979CA] dark:text-blue-300 font-medium hover:bg-[#DCEAF9] dark:hover:bg-[#273852]'
              }`}
            >
              Text
            </button>
          )}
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

      {/* Ribbon Content (x-scrollable only, NO y-clipping for dropdowns since they render in FloatingPortalMenu!) */}
      <div className="bg-[#F5F6F7] dark:bg-[#252A33] px-2 py-1.5 min-h-[94px] flex items-stretch overflow-x-auto overflow-y-visible">
        {props.activeTab === 'home' && (
          <div className="flex items-stretch gap-1">
            {renderClipboardGroup()}

            {/* 2. IMAGE GROUP */}
            <div className="flex flex-col justify-between px-2.5 border-r border-[#DADCE0] dark:border-[#343B46] shrink-0">
              <div className="flex items-center gap-1.5 h-[66px]">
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
                    ref={selectBtnRef}
                    type="button"
                    disabled={!props.hasCanvas}
                    onClick={() => toggleMenu('select')}
                    className="flex items-center justify-center gap-0.5 px-1.5 py-0.5 text-[11px] rounded-xs hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] disabled:opacity-40 cursor-pointer disabled:cursor-default"
                  >
                    <span>Select</span>
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => props.onSelectTool('move')}
                    disabled={!props.hasCanvas}
                    title="Move active or checked layers inside canvas"
                    className={`flex items-center gap-1.5 px-2 py-1 text-[11.5px] rounded-xs border disabled:opacity-40 cursor-pointer disabled:cursor-default whitespace-nowrap ${
                      props.activeTool === 'move'
                        ? 'bg-[#CCE4F7] dark:bg-[#2D4463] border-[#6BA8DE] dark:border-[#4F83CC] text-[#0E5AA7] dark:text-blue-300'
                        : 'border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] hover:border-[#A9D0F5] dark:hover:border-[#4B5563]'
                    }`}
                  >
                    <Move className="w-3.5 h-3.5" />
                    <span>Move</span>
                  </button>

                  <button
                    type="button"
                    onClick={props.onCrop}
                    disabled={!props.hasCanvas || !props.hasSelection}
                    className="flex items-center gap-1.5 px-2 py-1 text-[11.5px] rounded-xs hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] border border-transparent hover:border-[#A9D0F5] dark:hover:border-[#4B5563] disabled:opacity-40 cursor-pointer disabled:cursor-default whitespace-nowrap"
                  >
                    <Crop className="w-3.5 h-3.5" />
                    <span>Crop</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => props.onOpenModal('resize')}
                    disabled={!props.hasCanvas}
                    className="flex items-center gap-1.5 px-2 py-1 text-[11.5px] rounded-xs hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] border border-transparent hover:border-[#A9D0F5] dark:hover:border-[#4B5563] disabled:opacity-40 cursor-pointer disabled:cursor-default whitespace-nowrap"
                    title="Resize (Ctrl+W)"
                  >
                    <Scaling className="w-3.5 h-3.5" />
                    <span>Resize</span>
                  </button>

                  <button
                    ref={rotateBtnRef}
                    type="button"
                    disabled={!props.hasCanvas}
                    onClick={() => toggleMenu('rotate')}
                    className="flex items-center gap-1 px-2 py-1 text-[11.5px] rounded-xs hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] border border-transparent hover:border-[#A9D0F5] dark:hover:border-[#4B5563] disabled:opacity-40 cursor-pointer disabled:cursor-default whitespace-nowrap"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>Rotate</span>
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <div className="text-center text-[10.5px] text-[#666] dark:text-slate-400">
                Image
              </div>
            </div>

            {/* 3. TOOLS GROUP */}
            <div className="flex flex-col justify-between px-2.5 border-r border-[#DADCE0] dark:border-[#343B46] shrink-0">
              <div className="flex items-center gap-2.5 h-[66px]">
                <div className="grid grid-cols-4 grid-rows-2 gap-1">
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
                      className="w-13 h-6 px-1.5 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#16191F] text-right font-mono-tabular text-[11.5px]"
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
                      className="w-13 h-6 px-1.5 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#16191F] text-right font-mono-tabular text-[11.5px]"
                    />
                  </label>
                </div>
              </div>
              <div className="text-center text-[10.5px] text-[#666] dark:text-slate-400">
                Tools
              </div>
            </div>

            {/* 4. BRUSHES GROUP */}
            <div className="flex flex-col justify-between px-2 border-r border-[#DADCE0] dark:border-[#343B46] shrink-0">
              <div className="flex items-center h-[66px]">
                <button
                  ref={brushesBtnRef}
                  type="button"
                  disabled={!props.hasCanvas}
                  onClick={() => {
                    props.onSelectTool('brush');
                    toggleMenu('brushes');
                  }}
                  className={`flex flex-col items-center justify-center px-2 py-1 rounded-xs border cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                    props.activeTool === 'brush'
                      ? 'bg-[#CCE4F7] dark:bg-[#2D4463] border-[#6BA8DE] dark:border-[#4F83CC]'
                      : 'border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] hover:border-[#A9D0F5] dark:hover:border-[#4B5563]'
                  }`}
                >
                  <Brush className="w-6 h-6 text-[#D97706] dark:text-amber-400" />
                  <span className="flex items-center gap-0.5 text-[11px] mt-1">
                    <span>Brushes</span>
                    <ChevronDown className="w-3 h-3" />
                  </span>
                </button>
              </div>
              <div className="text-center text-[10.5px] text-[#666] dark:text-slate-400">
                Brushes
              </div>
            </div>

            {/* 5. SHAPES + OUTLINE & FILL GROUP */}
            <div className="flex flex-col justify-between px-2.5 border-r border-[#DADCE0] dark:border-[#343B46] shrink-0">
              <div className="flex items-center gap-1.5 h-[66px]">
                <button
                  ref={shapesBtnRef}
                  type="button"
                  disabled={!props.hasCanvas}
                  onClick={() => toggleMenu('shapes')}
                  className={`flex flex-col items-center justify-center px-2.5 py-1 rounded-xs border cursor-pointer disabled:opacity-40 disabled:cursor-default ${
                    props.activeTool === 'shape'
                      ? 'bg-[#CCE4F7] dark:bg-[#2D4463] border-[#6BA8DE] dark:border-[#4F83CC]'
                      : 'border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] hover:border-[#A9D0F5] dark:hover:border-[#4B5563]'
                  }`}
                >
                  <Shapes className="w-6 h-6 text-[#1979CA] dark:text-blue-400" />
                  <span className="flex items-center gap-0.5 text-[11px] mt-1">
                    <span>Shapes</span>
                    <ChevronDown className="w-3 h-3" />
                  </span>
                </button>

                <div className="flex flex-col justify-center gap-1">
                  <button
                    ref={outlineBtnRef}
                    type="button"
                    disabled={!props.hasCanvas}
                    onClick={() => toggleMenu('outline')}
                    className="flex items-center justify-between gap-1.5 px-2 py-1 text-[11.5px] rounded-xs hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] border border-transparent hover:border-[#A9D0F5] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    <span className="flex items-center gap-1.5">
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Outline</span>
                    </span>
                    <ChevronDown className="w-3 h-3" />
                  </button>
                  <button
                    ref={fillBtnRef}
                    type="button"
                    disabled={!props.hasCanvas}
                    onClick={() => toggleMenu('fill')}
                    className="flex items-center justify-between gap-1.5 px-2 py-1 text-[11.5px] rounded-xs hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] border border-transparent hover:border-[#A9D0F5] disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    <span className="flex items-center gap-1.5">
                      <Paintbrush className="w-3.5 h-3.5" />
                      <span>Fill</span>
                    </span>
                    <ChevronDown className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <div className="text-center text-[10.5px] text-[#666] dark:text-slate-400">
                Shapes
              </div>
            </div>

            {/* 6. COLORS GROUP */}
            {renderColorsGroup()}

            {/* 7. LAYERS & PICTURE GROUP */}
            <div className="flex flex-col justify-between pl-2.5 pr-1 shrink-0">
              <div className="flex items-center gap-1.5 h-[66px]">
                <button
                  ref={layersBtnRef}
                  type="button"
                  disabled={!props.hasCanvas}
                  onClick={() => toggleMenu('layers')}
                  className="flex flex-col items-center justify-center px-2.5 py-1 rounded-xs border border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] hover:border-[#A9D0F5] dark:hover:border-[#4B5563] disabled:opacity-40 cursor-pointer disabled:cursor-default"
                >
                  <Layers className="w-6 h-6 text-[#1E293B] dark:text-slate-200" />
                  <span className="flex items-center gap-0.5 text-[11px] mt-1">
                    <span>Layers</span>
                    <ChevronDown className="w-3 h-3" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={props.onLoadPictureLayer}
                  title="Load image as new independent layer"
                  className="flex flex-col items-center justify-center px-2.5 py-1 rounded-xs border border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46] hover:border-[#A9D0F5] dark:hover:border-[#4B5563] cursor-pointer"
                >
                  <ImagePlus className="w-6 h-6 text-[#1979CA] dark:text-blue-400" />
                  <span className="text-[11px] mt-1 whitespace-nowrap">
                    Picture
                  </span>
                </button>
              </div>
              <div className="text-center text-[10.5px] text-[#666] dark:text-slate-400">
                Layers & Media
              </div>
            </div>
          </div>
        )}

        {props.activeTab === 'view' && (
          <div className="flex items-stretch gap-1">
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

        {/* CONTEXTUAL TEXT RIBBON TAB */}
        {props.activeTab === 'text' && (
          <div className="flex items-stretch gap-1">
            {renderClipboardGroup()}

            {/* Font Group */}
            <div className="flex flex-col justify-between px-2.5 border-r border-[#DADCE0] dark:border-[#343B46] shrink-0">
              <div className="flex flex-col justify-center gap-1.5 h-[66px]">
                <select
                  value={props.textStyle.fontFamily}
                  onChange={(e) =>
                    props.onChangeTextStyle({ fontFamily: e.target.value })
                  }
                  className="w-44 h-6 px-2 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#16191F] text-[12px]"
                >
                  {FONT_FAMILIES.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-1">
                  <select
                    value={props.textStyle.fontSize}
                    onChange={(e) =>
                      props.onChangeTextStyle({
                        fontSize: Number(e.target.value),
                      })
                    }
                    className="w-16 h-6 px-1.5 border border-[#8E8F8F] dark:border-[#4B5563] bg-white dark:bg-[#16191F] text-[12px] font-mono-tabular"
                  >
                    {FONT_SIZES.map((sz) => (
                      <option key={sz} value={sz}>
                        {sz}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() =>
                      props.onChangeTextStyle({ bold: !props.textStyle.bold })
                    }
                    title="Bold"
                    className={`w-6 h-6 flex items-center justify-center border cursor-pointer ${
                      props.textStyle.bold
                        ? 'bg-[#CCE4F7] dark:bg-[#2D4463] border-[#6BA8DE]'
                        : 'border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46]'
                    }`}
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      props.onChangeTextStyle({ italic: !props.textStyle.italic })
                    }
                    title="Italic"
                    className={`w-6 h-6 flex items-center justify-center border cursor-pointer ${
                      props.textStyle.italic
                        ? 'bg-[#CCE4F7] dark:bg-[#2D4463] border-[#6BA8DE]'
                        : 'border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46]'
                    }`}
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      props.onChangeTextStyle({
                        underline: !props.textStyle.underline,
                      })
                    }
                    title="Underline"
                    className={`w-6 h-6 flex items-center justify-center border cursor-pointer ${
                      props.textStyle.underline
                        ? 'bg-[#CCE4F7] dark:bg-[#2D4463] border-[#6BA8DE]'
                        : 'border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46]'
                    }`}
                  >
                    <Underline className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      props.onChangeTextStyle({
                        strikethrough: !props.textStyle.strikethrough,
                      })
                    }
                    title="Strikethrough"
                    className={`w-6 h-6 flex items-center justify-center border cursor-pointer ${
                      props.textStyle.strikethrough
                        ? 'bg-[#CCE4F7] dark:bg-[#2D4463] border-[#6BA8DE]'
                        : 'border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46]'
                    }`}
                  >
                    <Strikethrough className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="text-center text-[10.5px] text-[#666] dark:text-slate-400">
                Font
              </div>
            </div>

            {/* Background Group */}
            <div className="flex flex-col justify-between px-2.5 border-r border-[#DADCE0] dark:border-[#343B46] shrink-0">
              <div className="flex flex-col justify-center gap-1 h-[66px]">
                <button
                  type="button"
                  onClick={() =>
                    props.onChangeTextStyle({ backgroundMode: 'opaque' })
                  }
                  className={`flex items-center gap-2 px-2.5 py-1 border text-[11.5px] cursor-pointer ${
                    props.textStyle.backgroundMode === 'opaque'
                      ? 'bg-[#CCE4F7] dark:bg-[#2D4463] border-[#6BA8DE]'
                      : 'border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46]'
                  }`}
                >
                  <span className="w-4 h-4 border border-[#8E8F8F] bg-white text-[#1E1E1E] text-[10px] font-bold flex items-center justify-center">
                    A
                  </span>
                  <span>Opaque</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    props.onChangeTextStyle({ backgroundMode: 'transparent' })
                  }
                  className={`flex items-center gap-2 px-2.5 py-1 border text-[11.5px] cursor-pointer ${
                    props.textStyle.backgroundMode === 'transparent'
                      ? 'bg-[#CCE4F7] dark:bg-[#2D4463] border-[#6BA8DE]'
                      : 'border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46]'
                  }`}
                >
                  <span className="w-4 h-4 border border-dashed border-[#8E8F8F] text-[10px] font-bold flex items-center justify-center">
                    A
                  </span>
                  <span>Transparent</span>
                </button>
              </div>
              <div className="text-center text-[10.5px] text-[#666] dark:text-slate-400">
                Background
              </div>
            </div>

            {renderColorsGroup()}
          </div>
        )}
      </div>

      {/* PORTAL FLOATING DROPDOWNS (Zero clipping!) */}
      {openDropdown === 'paste' && (
        <FloatingPortalMenu
          anchorEl={pasteBtnRef.current}
          onClose={() => setOpenDropdown(null)}
          minWidth={165}
        >
          <div className="py-1 w-44">
            <button
              type="button"
              disabled={!props.hasClipboard}
              onClick={() => {
                setOpenDropdown(null);
                props.onPaste();
              }}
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
        </FloatingPortalMenu>
      )}

      {openDropdown === 'select' && (
        <FloatingPortalMenu
          anchorEl={selectBtnRef.current}
          onClose={() => setOpenDropdown(null)}
          minWidth={224}
        >
          <div className="py-1 w-56">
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
        </FloatingPortalMenu>
      )}

      {openDropdown === 'rotate' && (
        <FloatingPortalMenu
          anchorEl={rotateBtnRef.current}
          onClose={() => setOpenDropdown(null)}
          minWidth={192}
        >
          <div className="py-1 w-48">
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
        </FloatingPortalMenu>
      )}

      {openDropdown === 'brushes' && (
        <FloatingPortalMenu
          anchorEl={brushesBtnRef.current}
          onClose={() => setOpenDropdown(null)}
          minWidth={230}
        >
          <div className="p-2 w-60">
            <div className="px-1.5 pb-1.5 mb-1.5 border-b border-[#E5E7EB] dark:border-[#343B46] text-[11px] font-semibold text-[#555] dark:text-slate-400">
              Brushes
            </div>
            <div className="grid grid-cols-3 gap-1">
              {BRUSH_OPTIONS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  title={b.label}
                  onClick={() => {
                    props.onSelectBrush(b.id);
                    props.onSelectTool('brush');
                    setOpenDropdown(null);
                  }}
                  className={`flex flex-col items-center justify-center p-2 border rounded-xs cursor-pointer ${
                    props.activeBrush === b.id && props.activeTool === 'brush'
                      ? 'bg-[#CCE4F7] dark:bg-[#2D4463] border-[#6BA8DE]'
                      : 'border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#323A46]'
                  }`}
                >
                  <Brush className="w-5 h-5 text-[#1979CA] dark:text-blue-400 mb-1" />
                  <span className="text-[10px] leading-tight text-center line-clamp-2">
                    {b.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </FloatingPortalMenu>
      )}

      {openDropdown === 'shapes' && (
        <FloatingPortalMenu
          anchorEl={shapesBtnRef.current}
          onClose={() => setOpenDropdown(null)}
          minWidth={350}
        >
          <div className="w-[360px] max-h-[460px] overflow-y-auto p-1.5">
            {SHAPE_CATEGORIES.map((category) => {
              const items = activeCategoryShapes(category);
              const collapsed = Boolean(collapsedCategories[category]);
              return (
                <div key={category} className="mb-1">
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedCategories((prev) => ({
                        ...prev,
                        [category]: !prev[category],
                      }))
                    }
                    className="w-full flex items-center gap-1.5 px-2 py-1 text-left text-[11.5px] font-semibold bg-[#F0F2F5] dark:bg-[#252A33] hover:bg-[#E5EAF1] dark:hover:bg-[#2F3643] border border-[#DCE0E6] dark:border-[#343B46] cursor-pointer"
                  >
                    {collapsed ? (
                      <ChevronRight className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                    <span>{category}</span>
                    <span className="ml-auto text-[10px] font-mono-tabular opacity-65">
                      {items.length}
                    </span>
                  </button>

                  {!collapsed && (
                    <div className="grid grid-cols-6 gap-1 p-1.5 bg-white dark:bg-[#191D24]">
                      {items.map((shape) => (
                        <button
                          key={shape.id}
                          type="button"
                          title={shape.label}
                          onClick={() => {
                            props.onPickShape(shape.id);
                            setOpenDropdown(null);
                          }}
                          className={`w-11 h-9 flex items-center justify-center border rounded-xs cursor-pointer ${
                            props.activeShapeId === shape.id &&
                            props.activeTool === 'shape'
                              ? 'bg-[#CCE4F7] dark:bg-[#2D4463] border-[#6BA8DE]'
                              : 'border-transparent hover:bg-[#E5F1FB] dark:hover:bg-[#2E3642]'
                          }`}
                        >
                          <svg
                            viewBox="0 0 24 24"
                            className="w-6 h-6"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d={shape.iconPath} />
                          </svg>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </FloatingPortalMenu>
      )}

      {openDropdown === 'outline' && (
        <FloatingPortalMenu
          anchorEl={outlineBtnRef.current}
          onClose={() => setOpenDropdown(null)}
          minWidth={170}
        >
          <div className="py-1 w-44">
            {TEXTURE_STYLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  props.onOutlineStyleChange(opt.id);
                  setOpenDropdown(null);
                }}
                className={`w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#2F3744] cursor-pointer ${
                  props.outlineStyle === opt.id
                    ? 'bg-[#CCE4F7] dark:bg-[#2D4463] font-medium'
                    : ''
                }`}
              >
                <span>{opt.id === 'none' ? 'No outline' : opt.label}</span>
              </button>
            ))}
          </div>
        </FloatingPortalMenu>
      )}

      {openDropdown === 'fill' && (
        <FloatingPortalMenu
          anchorEl={fillBtnRef.current}
          onClose={() => setOpenDropdown(null)}
          minWidth={170}
        >
          <div className="py-1 w-44">
            {TEXTURE_STYLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  props.onFillStyleChange(opt.id);
                  setOpenDropdown(null);
                }}
                className={`w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-[#E5F1FB] dark:hover:bg-[#2F3744] cursor-pointer ${
                  props.fillStyle === opt.id
                    ? 'bg-[#CCE4F7] dark:bg-[#2D4463] font-medium'
                    : ''
                }`}
              >
                <span>{opt.id === 'none' ? 'No fill' : opt.label}</span>
              </button>
            ))}
          </div>
        </FloatingPortalMenu>
      )}

      {openDropdown === 'layers' && (
        <FloatingPortalMenu
          anchorEl={layersBtnRef.current}
          onClose={() => setOpenDropdown(null)}
          minWidth={276}
          alignRight
        >
          <LayersPopover
            layers={props.layers}
            activeLayerId={props.activeLayerId}
            revision={props.revision}
            hasCopiedLayer={props.hasCopiedLayer}
            onSelectLayer={props.onSelectLayer}
            onToggleChecked={props.onToggleLayerChecked}
            onToggleLock={props.onToggleLayerLock}
            onToggleVisible={props.onToggleLayerVisible}
            onRenameLayer={props.onRenameLayer}
            onChangeBlendMode={props.onChangeLayerBlendMode}
            onChangeOpacity={props.onChangeLayerOpacity}
            onReorderLayer={props.onReorderLayer}
            onNewLayer={props.onNewLayer}
            onDeleteLayer={props.onDeleteLayer}
            onDuplicateLayer={props.onDuplicateLayer}
            onCopyLayer={props.onCopyLayer}
            onPasteLayer={props.onPasteLayer}
            onMergeSelected={props.onMergeSelectedLayers}
            onMergeVisible={props.onMergeVisibleLayers}
            onClose={() => setOpenDropdown(null)}
          />
        </FloatingPortalMenu>
      )}
    </header>
  );
}
