# Advanced Pixel Resolution Calculator

A **Windows 10 Paint-inspired multi-layer image editor and pixel resolution calculator** created by **Kasra Eskandari**.  
Designed for digital artists, pixel planners, and AI image workflows (including ComfyUI bucket presets), it pairs a familiar classic ribbon interface with Photoshop-style layers, PSD support, precision selection tools, and an unblocked megapixel resolution calculator.

---

## Core Capabilities

### 1. Pixel Resolution & Aspect Ratio Planning
- **Resolution Calculator**
  - Enter any positive **Target Megapixels (MP)** estimate (integers or arbitrary decimals without step-rounding restrictions).
  - Choose from standard aspect ratios (`1:1`, `4:3`, `3:2`, `5:4`, `16:10`, `16:9`, `21:9`, `9:16`, `2:3`, `3:4`) or enter a **Custom** ratio.
  - Enforce block alignment with **Divisible By** constraints (`4`, `8`, `16`, `32`, `64`).
  - Calculates the closest divisor-aligned `width × height` around the target aspect ratio and reports actual pixel count, **actual MP used**, actual aspect ratio, divisibility confirmation, and variance from your target.
  - Create a blank canvas (transparent or solid) directly from the calculated resolution.
- **Select by Resolution**
  - Interactive aspect-ratio marquee tool on the canvas with preset buckets—including **Comfy UI** standard resolutions (`1024×1024`, `1152×896`, `1216×832`, `1344×768`, `1536×640`, and portrait equivalents).
  - Drag, resize, or nudge the framing box with arrow keys, then press `Enter` to convert it into an active pixel selection.
- **Canvas Properties**
  - Configure canvas dimensions in **Pixels**, **Inches**, or **Centimeters**, toggle **Transparent canvas**, and switch between **Color** and classic **Black and white** mode (with 8×8 dithered halftone pattern swatches).

### 2. Multi-Layer & PSD Workflow
- **Non-Destructive Layer Stack**
  - Create, delete, duplicate, copy/paste, rename, and drag-and-drop reorder layers with live layer thumbnails.
  - Toggle layer visibility, lock state, per-layer opacity (`0–100%`), and **8 blend modes**: `Normal`, `Multiply`, `Screen`, `Overlay`, `Darken`, `Lighten`, `Difference`, and `Exclusion`.
  - Check multiple layers to batch **Merge Selected**, **Merge Visible**, resize, flip, or rotate without flattening the entire document.
- **File Import, Save & Export**
  - Open and save editable multi-layer **`.psd`** project files (powered by `ag-psd`).
  - Import standard raster images with placement options (**Original**, **Fit**, **Fill**, **Stretch**).
  - Export projects to **PSD**, **PNG** (lossless with alpha), **JPEG**, **WEBP**, or **BMP**, with Recent Pictures history.

### 3. Drawing, Brushes, Text & Shapes
- **Drawing & Retouching Tools**
  - **Pencil**, **Eraser**, **Flood Fill (Bucket)**, **Eyedropper**, **Magnifier**, **Pan**, and **Move**.
  - **9 Brush Engines**: Standard, Calligraphy 1, Calligraphy 2, Airbrush, Oil, Crayon, Marker, Natural Pencil, and Watercolor.
  - **Color 1 / Color 2** dual-color workflow with classic 30-swatch Paint palette, custom **Edit Colors** dialog, and 20 dithered monochrome patterns in Black & White mode.
- **Rich Text Tool**
  - Dedicated contextual **Text** ribbon tab with font family selector, font size, **Bold**, **Italic**, **Underline**, **Strikethrough**, and **Opaque / Transparent** background modes.
- **Vector-to-Raster Shapes Catalog**
  - **9 shape categories**: Lines & Arrows, Curves & Polygons, Connectors, Basic Shapes, Symbol Shapes, Block Arrows, Flowchart, Callouts, and Stars & Banners.
  - Configurable stroke width and **7 Outline / Fill texture styles** (`No`, `Solid color`, `Crayon`, `Marker`, `Oil`, `Natural pencil`, `Watercolor`), with interactive resize and rotation handles before committing.

### 4. Photoshop-Style Selections & Transforms
- **Selection Modes**: Rectangular Marquee, Freeform Lasso, Polygonal Lasso, **Magic Wand** (with contiguous contour marching ants, `Shift` to add, `Alt` to subtract, and click-to-replace), and Select by Resolution.
- **Selection Actions**: Move, resize (`Shift` to lock aspect ratio), rotate (`Shift` for 1° fine steps), **Transparent Selection** (omit Color 2 background), **Invert Selection**, **Crop to Selection**, Cut/Copy/Paste, `Delete` to clear pixels, and `Esc` to cancel and restore original layer pixels without deleting them.
- **Target-Aware Transforms**: **Resize** (`Ctrl+W` with Fit / Stretch / Fill modes), **Flip Horizontal / Vertical**, **Rotate 90° CW/CCW**, **Rotate 180°**, and **Rotate by Degree** operating cleanly on the active selection or target unlocked layer(s).

### 5. Desktop-Grade Workspace & UX
- **Classic Ribbon UI (`Home`, `View`, `Text`)** with **Light** and **Dark** themes.
- **Precision Aids**: Pixel **Rulers** (`Ctrl+R`), **Gridlines** (`Ctrl+G`), smart alignment **Snap Guides**, floating **Thumbnail Preview** window, zoom controls, and `F11` Full Screen mode.
- **Draggable Dialog Windows**: All modal dialogs (`Canvas Properties`, `Resolution Calculator`, `Resize`, `Edit Colors`, etc.) can be dragged smoothly by their title bars while staying clamped inside the viewport.
- **Full History Stack**: Multi-step Undo (`Ctrl+Z`) and Redo (`Ctrl+Y`).

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Ctrl + N` | New canvas (Canvas Properties) |
| `Ctrl + O` | Open `.psd` project or image |
| `Ctrl + S` | Save multi-layer `.psd` or export image |
| `Ctrl + E` | Canvas Properties |
| `Ctrl + W` | Resize (selection/layer-aware) |
| `Ctrl + Z` / `Ctrl + Y` | Undo / Redo |
| `Ctrl + X` / `Ctrl + C` / `Ctrl + V` | Cut / Copy / Paste selection |
| `Ctrl + A` | Select active unlocked layer bounds |
| `Delete` | Clear active selection pixels |
| `Enter` | Commit selection, transform, shape, or text |
| `Esc` | Cancel selection/transform without deleting pixels |
| `Shift + Drag` | Lock aspect ratio on resize / 1° fine rotation |
| `Arrow Keys` | Nudge selection or resolution box by `1px` |
| `Ctrl + R` / `Ctrl + G` | Toggle Rulers / Gridlines |
| `F11` | Toggle Full screen |

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Motion
- **PSD & Canvas Engine:** HTML5 2D Canvas, `ag-psd`
- **Desktop Runtime & Packaging:** Electron, `electron-builder` (Windows x64 NSIS Installer & Portable `.exe`)
- **Build Tooling:** Vite

---

## Development & Build Scripts

```bash
# Install dependencies
npm install

# Run web dev server (port 3000)
npm run dev

# Run Electron desktop app in development (with dev server running)
npm run electron:dev

# Type-check and build production web bundle
npm run lint
npm run build

# Build Windows x64 installer & portable executable
npm run electron:build