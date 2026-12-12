import { TextureStyle } from '../types/editor';
import {
  getPatternScaleFromPenSize,
  resolveBaseHexColor,
  resolveCanvasFillStyle,
} from '../constants/palette';

export interface ShapeDefinition {
  id: string;
  label: string;
  category: ShapeCategory;
  /** SVG path in 0..24 viewBox for crisp icon preview */
  iconPath: string;
  isLineOnly?: boolean;
}

export type ShapeCategory =
  | 'Lines and Arrows'
  | 'Curves and Polygons'
  | 'Connectors'
  | 'Basic Shapes'
  | 'Symbol Shapes'
  | 'Block Arrows'
  | 'Flowchart'
  | 'Callouts'
  | 'Stars and Banners';

export const SHAPE_CATEGORIES: ShapeCategory[] = [
  'Lines and Arrows',
  'Curves and Polygons',
  'Connectors',
  'Basic Shapes',
  'Symbol Shapes',
  'Block Arrows',
  'Flowchart',
  'Callouts',
  'Stars and Banners',
];

export const TEXTURE_STYLE_OPTIONS: { id: TextureStyle; label: string; isOutlineOnly?: boolean }[] = [
  { id: 'none', label: 'No' },
  { id: 'solid', label: 'Solid color' },
  { id: 'crayon', label: 'Crayon' },
  { id: 'marker', label: 'Marker' },
  { id: 'oil', label: 'Oil' },
  { id: 'naturalPencil', label: 'Natural pencil' },
  { id: 'watercolor', label: 'Watercolor' },
];

export const SHAPES_CATALOG: ShapeDefinition[] = [
  // 1. Lines and Arrows
  { id: 'line', label: 'Line', category: 'Lines and Arrows', iconPath: 'M3 21 L21 3', isLineOnly: true },
  { id: 'arrow-line', label: 'Arrow', category: 'Lines and Arrows', iconPath: 'M3 12 L20 12 M15 7 L20 12 L15 17', isLineOnly: true },
  { id: 'double-arrow-line', label: 'Double Arrow', category: 'Lines and Arrows', iconPath: 'M4 12 L20 12 M8 8 L4 12 L8 16 M16 8 L20 12 L16 16', isLineOnly: true },
  { id: 'dashed-line', label: 'Dashed Line', category: 'Lines and Arrows', iconPath: 'M3 12 L8 12 M10 12 L14 12 M16 12 L21 12', isLineOnly: true },
  { id: 'dotted-line', label: 'Dotted Line', category: 'Lines and Arrows', iconPath: 'M3 12 L5 12 M8 12 L10 12 M13 12 L15 12 M18 12 L20 12', isLineOnly: true },
  { id: 'dashed-arrow', label: 'Dashed Arrow', category: 'Lines and Arrows', iconPath: 'M3 12 L7 12 M10 12 L14 12 M17 12 L20 12 M16 8 L20 12 L16 16', isLineOnly: true },
  { id: 'angle-shape', label: 'Angle', category: 'Lines and Arrows', iconPath: 'M18 6 L5 18 L20 18', isLineOnly: true },

  // 2. Curves and Polygons
  { id: 'curve', label: 'Curve', category: 'Curves and Polygons', iconPath: 'M3 18 Q12 2 21 18', isLineOnly: true },
  { id: 'arc', label: 'Arc', category: 'Curves and Polygons', iconPath: 'M4 19 A15 15 0 0 1 20 5', isLineOnly: true },
  { id: 'freeform-poly', label: 'Freeform Polygon', category: 'Curves and Polygons', iconPath: 'M4 17 L7 5 L18 8 L20 18 L11 20 Z' },
  { id: 'closed-poly', label: 'Closed Polygon', category: 'Curves and Polygons', iconPath: 'M5 8 L12 3 L20 9 L17 19 L7 19 Z' },
  { id: 'crescent', label: 'Crescent', category: 'Curves and Polygons', iconPath: 'M15 4 A8 8 0 1 0 15 20 A6 6 0 1 1 15 4 Z' },
  { id: 'pie', label: 'Pie', category: 'Curves and Polygons', iconPath: 'M12 12 L12 3 A9 9 0 1 1 4 16 Z' },

  // 3. Connectors
  { id: 'conn-straight', label: 'Straight Connector', category: 'Connectors', iconPath: 'M4 4 L20 20', isLineOnly: true },
  { id: 'conn-elbow', label: 'Elbow Connector', category: 'Connectors', iconPath: 'M4 5 L12 5 L12 19 L20 19', isLineOnly: true },
  { id: 'conn-curved', label: 'Curved Connector', category: 'Connectors', iconPath: 'M4 5 C14 5 10 19 20 19', isLineOnly: true },
  { id: 'conn-elbow-arrow', label: 'Elbow Arrow', category: 'Connectors', iconPath: 'M4 5 L12 5 L12 19 L20 19 M16 15 L20 19 L16 22', isLineOnly: true },
  { id: 'conn-curved-arrow', label: 'Curved Arrow', category: 'Connectors', iconPath: 'M4 6 C14 6 10 18 20 18 M16 14 L20 18 L16 22', isLineOnly: true },
  { id: 'conn-double', label: 'Double Connector', category: 'Connectors', iconPath: 'M4 6 L12 6 L12 18 L20 18 M7 3 L4 6 L7 9 M17 15 L20 18 L17 21', isLineOnly: true },

  // 4. Basic Shapes
  { id: 'rect', label: 'Rectangle', category: 'Basic Shapes', iconPath: 'M3 5 H21 V19 H3 Z' },
  { id: 'round-rect', label: 'Rounded Rectangle', category: 'Basic Shapes', iconPath: 'M6 5 H18 Q21 5 21 8 V16 Q21 19 18 19 H6 Q3 19 3 16 V8 Q3 5 6 5 Z' },
  { id: 'oval', label: 'Oval / Circle', category: 'Basic Shapes', iconPath: 'M12 4 A9 8 0 1 1 11.9 4 Z' },
  { id: 'triangle', label: 'Triangle', category: 'Basic Shapes', iconPath: 'M12 4 L21 20 H3 Z' },
  { id: 'right-triangle', label: 'Right Triangle', category: 'Basic Shapes', iconPath: 'M4 4 V20 H20 Z' },
  { id: 'diamond', label: 'Diamond', category: 'Basic Shapes', iconPath: 'M12 3 L21 12 L12 21 L3 12 Z' },
  { id: 'pentagon', label: 'Pentagon', category: 'Basic Shapes', iconPath: 'M12 3 L21 10 L17.5 20 H6.5 L3 10 Z' },
  { id: 'hexagon', label: 'Hexagon', category: 'Basic Shapes', iconPath: 'M7 4 H17 L21 12 L17 20 H7 L3 12 Z' },
  { id: 'heptagon', label: 'Heptagon', category: 'Basic Shapes', iconPath: 'M12 3 L19 6.5 L21 14 L16 20 H8 L3 14 L5 6.5 Z' },
  { id: 'octagon', label: 'Octagon', category: 'Basic Shapes', iconPath: 'M8 3 H16 L21 8 V16 L16 21 H8 L3 16 V8 Z' },
  { id: 'cross', label: 'Cross / Plus', category: 'Basic Shapes', iconPath: 'M9 3 H15 V9 H21 V15 H15 V21 H9 V15 H3 V9 H9 Z' },
  { id: 'cylinder', label: 'Cylinder', category: 'Basic Shapes', iconPath: 'M5 6 A7 3 0 1 1 19 6 A7 3 0 1 1 5 6 Z M5 6 V18 A7 3 0 0 0 19 18 V6' },
  { id: 'frame', label: 'Frame', category: 'Basic Shapes', iconPath: 'M3 4 H21 V20 H3 Z M7 8 V16 H17 V8 Z' },
  { id: 'donut', label: 'Donut / Ring', category: 'Basic Shapes', iconPath: 'M12 3 A9 9 0 1 1 11.9 3 Z M12 8 A4 4 0 1 0 12.1 8 Z' },
  { id: 'trapezoid', label: 'Trapezoid', category: 'Basic Shapes', iconPath: 'M7 5 H17 L21 19 H3 Z' },
  { id: 'parallelogram', label: 'Parallelogram', category: 'Basic Shapes', iconPath: 'M7 5 H21 L17 19 H3 Z' },

  // 5. Symbol Shapes
  { id: 'smiley', label: 'Smiley Face', category: 'Symbol Shapes', iconPath: 'M12 3 A9 9 0 1 1 11.9 3 Z M8 14 Q12 18 16 14' },
  { id: 'sun', label: 'Sun', category: 'Symbol Shapes', iconPath: 'M12 7 A5 5 0 1 1 11.9 7 Z M12 2 V5 M12 19 V22 M2 12 H5 M19 12 H22' },
  { id: 'moon', label: 'Moon', category: 'Symbol Shapes', iconPath: 'M15 3 A9 9 0 1 0 21 16 A7 7 0 1 1 15 3 Z' },
  { id: 'lightning', label: 'Lightning Bolt', category: 'Symbol Shapes', iconPath: 'M13 2 L5 13 H11 L9 22 L19 10 H13 Z' },
  { id: 'heart', label: 'Heart', category: 'Symbol Shapes', iconPath: 'M12 20 C12 20 4 14.5 4 9 A4.5 4.5 0 0 1 12 6.5 A4.5 4.5 0 0 1 20 9 C20 14.5 12 20 12 20 Z' },
  { id: 'cloud', label: 'Cloud', category: 'Symbol Shapes', iconPath: 'M6 18 H18 A4 4 0 0 0 18.5 10.2 A5.5 5.5 0 0 0 8 8.5 A4 4 0 0 0 6 18 Z' },
  { id: 'prohibited', label: 'Prohibited Symbol', category: 'Symbol Shapes', iconPath: 'M12 3 A9 9 0 1 1 11.9 3 Z M6 6 L18 18' },
  { id: 'brackets', label: 'Brackets []', category: 'Symbol Shapes', iconPath: 'M8 4 H5 V20 H8 M16 4 H19 V20 H16', isLineOnly: true },
  { id: 'braces', label: 'Braces {}', category: 'Symbol Shapes', iconPath: 'M8 4 Q6 4 6 7 V10 Q6 12 4 12 Q6 12 6 14 V17 Q6 20 8 20 M16 4 Q18 4 18 7 V10 Q18 12 20 12 Q18 12 18 14 V17 Q18 20 16 20', isLineOnly: true },
  { id: 'parens', label: 'Parentheses ()', category: 'Symbol Shapes', iconPath: 'M8 4 Q4 12 8 20 M16 4 Q20 12 16 20', isLineOnly: true },
  { id: 'gear', label: 'Gear / Cog', category: 'Symbol Shapes', iconPath: 'M10 3 H14 L15 6 L18 5 L20 8 L18 11 L21 12 V14 L18 15 L20 18 L17 20 L14 18 L13 21 H11 L10 18 L7 20 L4 17 L6 14 L3 13 V11 L6 10 L4 7 L7 5 L9 6 Z' },
  { id: 'compass', label: 'Four-Point Compass', category: 'Symbol Shapes', iconPath: 'M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z' },

  // 6. Block Arrows
  { id: 'ba-right', label: 'Right Arrow', category: 'Block Arrows', iconPath: 'M3 9 H14 V5 L21 12 L14 19 V15 H3 Z' },
  { id: 'ba-left', label: 'Left Arrow', category: 'Block Arrows', iconPath: 'M21 9 H10 V5 L3 12 L10 19 V15 H21 Z' },
  { id: 'ba-up', label: 'Up Arrow', category: 'Block Arrows', iconPath: 'M9 21 V10 H5 L12 3 L19 10 H15 V21 Z' },
  { id: 'ba-down', label: 'Down Arrow', category: 'Block Arrows', iconPath: 'M9 3 V14 H5 L12 21 L19 14 H15 V3 Z' },
  { id: 'ba-lr', label: 'Left-Right Arrow', category: 'Block Arrows', iconPath: 'M8 6 L3 12 L8 18 V14 H16 V18 L21 12 L16 6 V10 H8 Z' },
  { id: 'ba-ud', label: 'Up-Down Arrow', category: 'Block Arrows', iconPath: 'M6 8 L12 3 L18 8 H14 V16 H18 L12 21 L6 16 H10 V8 Z' },
  { id: 'ba-quad', label: 'Quad Arrow', category: 'Block Arrows', iconPath: 'M12 2 L15 6 H13 V10 H18 V8 L22 12 L18 16 V14 H13 V18 H15 L12 22 L9 18 H11 V14 H6 V16 L2 12 L6 8 V10 H11 V6 H9 Z' },
  { id: 'ba-bent', label: 'Bent Arrow', category: 'Block Arrows', iconPath: 'M4 20 V9 Q4 6 8 6 H16 V3 L21 8 L16 13 V10 H8 V20 Z' },
  { id: 'ba-uturn', label: 'U-Turn Arrow', category: 'Block Arrows', iconPath: 'M5 20 V9 A5 5 0 0 1 15 9 V14 H18 L13 20 L8 14 H11 V9 A1.5 1.5 0 0 0 8 9 V20 Z' },
  { id: 'ba-chevron', label: 'Chevron', category: 'Block Arrows', iconPath: 'M3 5 H15 L21 12 L15 19 H3 L9 12 Z' },
  { id: 'ba-notched', label: 'Notched Arrow', category: 'Block Arrows', iconPath: 'M3 8 H14 V5 L21 12 L14 19 V16 H3 L7 12 Z' },
  { id: 'ba-striped', label: 'Striped Arrow', category: 'Block Arrows', iconPath: 'M3 8 H5 V16 H3 Z M7 8 H14 V5 L21 12 L14 19 V16 H7 Z' },

  // 7. Flowchart
  { id: 'fc-process', label: 'Process', category: 'Flowchart', iconPath: 'M3 5 H21 V19 H3 Z' },
  { id: 'fc-alt-process', label: 'Alternate Process', category: 'Flowchart', iconPath: 'M6 5 H18 Q21 5 21 8 V16 Q21 19 18 19 H6 Q3 19 3 16 V8 Q3 5 6 5 Z' },
  { id: 'fc-decision', label: 'Decision', category: 'Flowchart', iconPath: 'M12 3 L21 12 L12 21 L3 12 Z' },
  { id: 'fc-data', label: 'Data', category: 'Flowchart', iconPath: 'M7 5 H21 L17 19 H3 Z' },
  { id: 'fc-predefined', label: 'Predefined Process', category: 'Flowchart', iconPath: 'M3 5 H21 V19 H3 Z M6 5 V19 M18 5 V19' },
  { id: 'fc-internal-storage', label: 'Internal Storage', category: 'Flowchart', iconPath: 'M3 5 H21 V19 H3 Z M7 5 V19 M3 9 H21' },
  { id: 'fc-document', label: 'Document', category: 'Flowchart', iconPath: 'M3 5 H21 V17 Q16 14 12 17 Q8 20 3 17 Z' },
  { id: 'fc-multi-doc', label: 'Multi-Document', category: 'Flowchart', iconPath: 'M7 3 H21 V14 H18 V16 H15 V19 H3 V8 H7 Z' },
  { id: 'fc-terminator', label: 'Terminator', category: 'Flowchart', iconPath: 'M8 6 H16 A5 5 0 0 1 16 18 H8 A5 5 0 0 1 8 6 Z' },
  { id: 'fc-preparation', label: 'Preparation', category: 'Flowchart', iconPath: 'M7 5 H17 L21 12 L17 19 H7 L3 12 Z' },
  { id: 'fc-manual-input', label: 'Manual Input', category: 'Flowchart', iconPath: 'M3 9 L21 5 V19 H3 Z' },
  { id: 'fc-manual-op', label: 'Manual Operation', category: 'Flowchart', iconPath: 'M3 5 H21 L17 19 H7 Z' },
  { id: 'fc-connector', label: 'Connector', category: 'Flowchart', iconPath: 'M12 4 A8 8 0 1 1 11.9 4 Z' },
  { id: 'fc-offpage', label: 'Off-Page Connector', category: 'Flowchart', iconPath: 'M4 4 H20 V14 L12 21 L4 14 Z' },
  { id: 'fc-summing', label: 'Summing Junction', category: 'Flowchart', iconPath: 'M12 4 A8 8 0 1 1 11.9 4 Z M6 6 L18 18 M18 6 L6 18' },
  { id: 'fc-or', label: 'Or', category: 'Flowchart', iconPath: 'M12 4 A8 8 0 1 1 11.9 4 Z M12 4 V20 M4 12 H20' },
  { id: 'fc-collate', label: 'Collate', category: 'Flowchart', iconPath: 'M4 4 H20 L4 20 H20 Z' },
  { id: 'fc-sort', label: 'Sort', category: 'Flowchart', iconPath: 'M12 3 L20 12 H4 Z M4 12 H20 L12 21 Z' },
  { id: 'fc-merge', label: 'Merge', category: 'Flowchart', iconPath: 'M4 5 H20 L12 20 Z' },

  // 8. Callouts
  { id: 'co-rect', label: 'Rectangular Callout', category: 'Callouts', iconPath: 'M3 4 H21 V15 H11 L6 20 V15 H3 Z' },
  { id: 'co-round', label: 'Rounded Callout', category: 'Callouts', iconPath: 'M6 4 H18 Q21 4 21 7 V13 Q21 16 18 16 H11 L6 20 V16 H6 Q3 16 3 13 V7 Q3 4 6 4 Z' },
  { id: 'co-oval', label: 'Oval Callout', category: 'Callouts', iconPath: 'M12 4 A9 6 0 1 1 6 15 L5 20 L10 16 A9 6 0 0 1 12 4 Z' },
  { id: 'co-cloud', label: 'Cloud Callout', category: 'Callouts', iconPath: 'M6 15 H18 A4 4 0 0 0 18 8 A5 5 0 0 0 8 7 A4 4 0 0 0 6 15 Z M5 19 A1.5 1.5 0 1 1 5.1 19' },
  { id: 'co-line1', label: 'Line Callout 1', category: 'Callouts', iconPath: 'M8 4 H21 V14 H8 Z M8 12 L3 20' },
  { id: 'co-line2', label: 'Line Callout 2', category: 'Callouts', iconPath: 'M9 4 H21 V14 H9 Z M9 9 L5 9 L3 19' },
  { id: 'co-thought', label: 'Thought Bubble', category: 'Callouts', iconPath: 'M6 14 H18 A3.5 3.5 0 0 0 18 7.5 A4.5 4.5 0 0 0 9 6.5 A3.5 3.5 0 0 0 6 14 Z' },

  // 9. Stars and Banners
  { id: 'star-4', label: '4-Point Star', category: 'Stars and Banners', iconPath: 'M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z' },
  { id: 'star-5', label: '5-Point Star', category: 'Stars and Banners', iconPath: 'M12 2 L14.9 8.6 L22 9.3 L16.6 14 L18.2 21 L12 17.3 L5.8 21 L7.4 14 L2 9.3 L9.1 8.6 Z' },
  { id: 'star-6', label: '6-Point Star', category: 'Stars and Banners', iconPath: 'M12 2 L15 7 H21 L18 12 L21 17 H15 L12 22 L9 17 H3 L6 12 L3 7 H9 Z' },
  { id: 'star-7', label: '7-Point Star', category: 'Stars and Banners', iconPath: 'M12 2 L14 8 L20 6 L16 11 L21 15 L15 15 L16 21 L12 17 L8 21 L9 15 L3 15 L8 11 L4 6 L10 8 Z' },
  { id: 'star-8', label: '8-Point Star', category: 'Stars and Banners', iconPath: 'M12 2 L14 7 L19 5 L17 10 L22 12 L17 14 L19 19 L14 17 L12 22 L10 17 L5 19 L7 14 L2 12 L7 10 L5 5 L10 7 Z' },
  { id: 'star-16', label: '16-Point Star', category: 'Stars and Banners', iconPath: 'M12 2 L13.5 6.5 L17 3.5 L16.5 8 L20.5 7 L18 10.5 L22 12 L18 13.5 L20.5 17 L16.5 16 L17 20.5 L13.5 17.5 L12 22 L10.5 17.5 L7 20.5 L7.5 16 L3.5 17 L6 13.5 L2 12 L6 10.5 L3.5 7 L7.5 8 L7 3.5 L10.5 6.5 Z' },
  { id: 'explosion-1', label: 'Explosion 1', category: 'Stars and Banners', iconPath: 'M12 3 L14 8 L19 4 L17 10 L22 12 L17 15 L20 20 L14 17 L11 22 L9 17 L4 19 L7 14 L2 11 L7 8 L5 4 L10 7 Z' },
  { id: 'explosion-2', label: 'Explosion 2', category: 'Stars and Banners', iconPath: 'M12 2 L15 6 L20 4 L18 9 L22 12 L18 15 L20 20 L15 18 L12 22 L9 18 L4 20 L6 15 L2 12 L6 9 L4 4 L9 6 Z' },
  { id: 'banner-ribbon', label: 'Ribbon Banner', category: 'Stars and Banners', iconPath: 'M2 9 H6 V6 H18 V9 H22 L20 13 L22 17 H16 V15 H8 V17 H2 L4 13 Z' },
  { id: 'banner-wave', label: 'Wave Banner', category: 'Stars and Banners', iconPath: 'M3 6 Q8 3 12 6 Q16 9 21 6 V18 Q16 21 12 18 Q8 15 3 18 Z' },
  { id: 'scroll-vert', label: 'Vertical Scroll', category: 'Stars and Banners', iconPath: 'M6 4 H19 V17 Q19 20 16 20 H5 Q3 20 3 18 V7 Q3 4 6 4 Z' },
  { id: 'scroll-horiz', label: 'Horizontal Scroll', category: 'Stars and Banners', iconPath: 'M4 6 H18 Q21 6 21 9 V18 H7 Q4 18 4 15 Z' },
];

function createStarPoints(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  points: number
): [number, number][] {
  const res: [number, number][] = [];
  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    res.push([cx + Math.cos(angle) * r, cy + Math.sin(angle) * r]);
  }
  return res;
}

function createPolygonPoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  sides: number
): [number, number][] {
  const res: [number, number][] = [];
  for (let i = 0; i < sides; i++) {
    const angle = (i * 2 * Math.PI) / sides - Math.PI / 2;
    res.push([cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry]);
  }
  return res;
}

function traceShapePath(
  ctx: CanvasRenderingContext2D,
  shapeId: string,
  w: number,
  h: number,
  pad: number
): boolean {
  const x = pad;
  const y = pad;
  const rw = Math.max(4, w - pad * 2);
  const rh = Math.max(4, h - pad * 2);
  const cx = x + rw / 2;
  const cy = y + rh / 2;

  ctx.beginPath();

  const poly = (pts: [number, number][], close = true) => {
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    if (close) ctx.closePath();
  };

  // Lines, Connectors & Brackets (stroke-only)
  if (shapeId === 'line' || shapeId === 'conn-straight') {
    ctx.moveTo(x, y + rh);
    ctx.lineTo(x + rw, y);
    return false;
  }
  if (shapeId === 'dashed-line' || shapeId === 'dotted-line') {
    ctx.setLineDash(shapeId === 'dashed-line' ? [12, 8] : [3, 6]);
    ctx.moveTo(x, cy);
    ctx.lineTo(x + rw, cy);
    return false;
  }
  if (shapeId === 'arrow-line' || shapeId === 'dashed-arrow') {
    if (shapeId === 'dashed-arrow') ctx.setLineDash([12, 8]);
    ctx.moveTo(x, cy);
    ctx.lineTo(x + rw - 4, cy);
    ctx.moveTo(x + rw - 16, cy - 10);
    ctx.lineTo(x + rw, cy);
    ctx.lineTo(x + rw - 16, cy + 10);
    return false;
  }
  if (shapeId === 'double-arrow-line') {
    ctx.moveTo(x, cy);
    ctx.lineTo(x + rw, cy);
    ctx.moveTo(x + 14, cy - 10);
    ctx.lineTo(x, cy);
    ctx.lineTo(x + 14, cy + 10);
    ctx.moveTo(x + rw - 14, cy - 10);
    ctx.lineTo(x + rw, cy);
    ctx.lineTo(x + rw - 14, cy + 10);
    return false;
  }
  if (shapeId === 'angle-shape') {
    ctx.moveTo(x + rw * 0.85, y);
    ctx.lineTo(x, y + rh);
    ctx.lineTo(x + rw, y + rh);
    return false;
  }
  if (shapeId === 'curve') {
    ctx.moveTo(x, y + rh);
    ctx.quadraticCurveTo(cx, y - rh * 0.4, x + rw, y + rh);
    return false;
  }
  if (shapeId === 'arc') {
    ctx.ellipse(x + rw, y + rh, rw, rh, 0, Math.PI, Math.PI * 1.5);
    return false;
  }
  if (shapeId === 'conn-elbow' || shapeId === 'conn-elbow-arrow' || shapeId === 'conn-double') {
    ctx.moveTo(x, y);
    ctx.lineTo(cx, y);
    ctx.lineTo(cx, y + rh);
    ctx.lineTo(x + rw, y + rh);
    if (shapeId === 'conn-elbow-arrow' || shapeId === 'conn-double') {
      ctx.moveTo(x + rw - 12, y + rh - 8);
      ctx.lineTo(x + rw, y + rh);
      ctx.lineTo(x + rw - 12, y + rh + 8);
    }
    if (shapeId === 'conn-double') {
      ctx.moveTo(x + 12, y - 8);
      ctx.lineTo(x, y);
      ctx.lineTo(x + 12, y + 8);
    }
    return false;
  }
  if (shapeId === 'conn-curved' || shapeId === 'conn-curved-arrow') {
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + rw * 0.65, y, x + rw * 0.35, y + rh, x + rw, y + rh);
    if (shapeId === 'conn-curved-arrow') {
      ctx.moveTo(x + rw - 12, y + rh - 8);
      ctx.lineTo(x + rw, y + rh);
      ctx.lineTo(x + rw - 12, y + rh + 8);
    }
    return false;
  }
  if (shapeId === 'brackets') {
    ctx.moveTo(x + rw * 0.25, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + rh);
    ctx.lineTo(x + rw * 0.25, y + rh);
    ctx.moveTo(x + rw * 0.75, y);
    ctx.lineTo(x + rw, y);
    ctx.lineTo(x + rw, y + rh);
    ctx.lineTo(x + rw * 0.75, y + rh);
    return false;
  }
  if (shapeId === 'braces') {
    ctx.moveTo(x + rw * 0.25, y);
    ctx.quadraticCurveTo(x + rw * 0.1, y, x + rw * 0.1, cy * 0.85);
    ctx.quadraticCurveTo(x, cy, x, cy);
    ctx.quadraticCurveTo(x + rw * 0.1, cy, x + rw * 0.1, cy * 1.15);
    ctx.quadraticCurveTo(x + rw * 0.1, y + rh, x + rw * 0.25, y + rh);
    ctx.moveTo(x + rw * 0.75, y);
    ctx.quadraticCurveTo(x + rw * 0.9, y, x + rw * 0.9, cy * 0.85);
    ctx.quadraticCurveTo(x + rw, cy, x + rw, cy);
    ctx.quadraticCurveTo(x + rw * 0.9, cy, x + rw * 0.9, cy * 1.15);
    ctx.quadraticCurveTo(x + rw * 0.9, y + rh, x + rw * 0.75, y + rh);
    return false;
  }
  if (shapeId === 'parens') {
    ctx.moveTo(x + rw * 0.25, y);
    ctx.quadraticCurveTo(x, cy, x + rw * 0.25, y + rh);
    ctx.moveTo(x + rw * 0.75, y);
    ctx.quadraticCurveTo(x + rw, cy, x + rw * 0.75, y + rh);
    return false;
  }

  // Closed fillable shapes
  switch (shapeId) {
    case 'rect':
    case 'fc-process':
      ctx.rect(x, y, rw, rh);
      break;
    case 'round-rect':
    case 'fc-alt-process': {
      const r = Math.min(rw, rh) * 0.18;
      ctx.roundRect(x, y, rw, rh, r);
      break;
    }
    case 'oval':
    case 'fc-connector':
    case 'smiley':
    case 'prohibited':
    case 'fc-summing':
    case 'fc-or':
      ctx.ellipse(cx, cy, rw / 2, rh / 2, 0, 0, Math.PI * 2);
      break;
    case 'triangle':
      poly([[cx, y], [x + rw, y + rh], [x, y + rh]]);
      break;
    case 'right-triangle':
      poly([[x, y], [x, y + rh], [x + rw, y + rh]]);
      break;
    case 'diamond':
    case 'fc-decision':
      poly([[cx, y], [x + rw, cy], [cx, y + rh], [x, cy]]);
      break;
    case 'pentagon':
    case 'closed-poly':
      poly(createPolygonPoints(cx, cy, rw / 2, rh / 2, 5));
      break;
    case 'hexagon':
    case 'fc-preparation':
      poly([[x + rw * 0.2, y], [x + rw * 0.8, y], [x + rw, cy], [x + rw * 0.8, y + rh], [x + rw * 0.2, y + rh], [x, cy]]);
      break;
    case 'heptagon':
      poly(createPolygonPoints(cx, cy, rw / 2, rh / 2, 7));
      break;
    case 'octagon':
      poly(createPolygonPoints(cx, cy, rw / 2, rh / 2, 8));
      break;
    case 'cross':
      poly([
        [x + rw * 0.33, y], [x + rw * 0.67, y], [x + rw * 0.67, y + rh * 0.33],
        [x + rw, y + rh * 0.33], [x + rw, y + rh * 0.67], [x + rw * 0.67, y + rh * 0.67],
        [x + rw * 0.67, y + rh], [x + rw * 0.33, y + rh], [x + rw * 0.33, y + rh * 0.67],
        [x, y + rh * 0.67], [x, y + rh * 0.33], [x + rw * 0.33, y + rh * 0.33],
      ]);
      break;
    case 'trapezoid':
      poly([[x + rw * 0.2, y], [x + rw * 0.8, y], [x + rw, y + rh], [x, y + rh]]);
      break;
    case 'parallelogram':
    case 'fc-data':
      poly([[x + rw * 0.22, y], [x + rw, y], [x + rw * 0.78, y + rh], [x, y + rh]]);
      break;
    case 'freeform-poly':
      poly([[x + rw * 0.1, y + rh * 0.7], [x + rw * 0.3, y], [x + rw * 0.85, y + rh * 0.2], [x + rw, y + rh * 0.85], [x + rw * 0.45, y + rh]]);
      break;
    case 'pie':
      ctx.moveTo(cx, cy);
      ctx.ellipse(cx, cy, rw / 2, rh / 2, 0, -Math.PI / 2, Math.PI * 1.2);
      ctx.closePath();
      break;
    case 'crescent':
    case 'moon':
      ctx.arc(cx, cy, Math.min(rw, rh) / 2, Math.PI * 0.35, Math.PI * 1.65);
      ctx.quadraticCurveTo(cx + rw * 0.1, cy, cx + Math.cos(Math.PI * 0.35) * (Math.min(rw, rh) / 2), cy + Math.sin(Math.PI * 0.35) * (Math.min(rw, rh) / 2));
      ctx.closePath();
      break;
    case 'heart':
      ctx.moveTo(cx, y + rh);
      ctx.bezierCurveTo(x - rw * 0.1, cy, x, y, cx, y + rh * 0.3);
      ctx.bezierCurveTo(x + rw, y, x + rw * 1.1, cy, cx, y + rh);
      ctx.closePath();
      break;
    case 'lightning':
      poly([
        [x + rw * 0.55, y], [x + rw * 0.15, y + rh * 0.55], [x + rw * 0.48, y + rh * 0.55],
        [x + rw * 0.38, y + rh], [x + rw * 0.88, y + rh * 0.42], [x + rw * 0.52, y + rh * 0.42],
      ]);
      break;
    case 'cloud':
    case 'co-cloud':
    case 'co-thought':
      ctx.moveTo(x + rw * 0.22, y + rh * 0.82);
      ctx.lineTo(x + rw * 0.78, y + rh * 0.82);
      ctx.bezierCurveTo(x + rw * 1.02, y + rh * 0.82, x + rw * 1.02, y + rh * 0.42, x + rw * 0.78, y + rh * 0.4);
      ctx.bezierCurveTo(x + rw * 0.78, y + rh * 0.08, x + rw * 0.34, y + rh * 0.08, x + rw * 0.28, y + rh * 0.36);
      ctx.bezierCurveTo(x + rw * 0.02, y + rh * 0.38, x + rw * 0.02, y + rh * 0.82, x + rw * 0.22, y + rh * 0.82);
      ctx.closePath();
      break;
    case 'ba-right':
    case 'ba-notched':
    case 'ba-striped':
      poly([
        [x, y + rh * 0.25], [x + rw * 0.62, y + rh * 0.25], [x + rw * 0.62, y],
        [x + rw, cy], [x + rw * 0.62, y + rh], [x + rw * 0.62, y + rh * 0.75],
        [shapeId === 'ba-notched' ? x + rw * 0.18 : x, shapeId === 'ba-notched' ? cy : y + rh * 0.75],
        ...(shapeId === 'ba-notched' ? [] : [[x, y + rh * 0.75] as [number, number]]),
      ]);
      break;
    case 'ba-left':
      poly([
        [x + rw, y + rh * 0.25], [x + rw * 0.38, y + rh * 0.25], [x + rw * 0.38, y],
        [x, cy], [x + rw * 0.38, y + rh], [x + rw * 0.38, y + rh * 0.75], [x + rw, y + rh * 0.75],
      ]);
      break;
    case 'ba-up':
      poly([
        [x + rw * 0.25, y + rh], [x + rw * 0.25, y + rh * 0.38], [x, y + rh * 0.38],
        [cx, y], [x + rw, y + rh * 0.38], [x + rw * 0.75, y + rh * 0.38], [x + rw * 0.75, y + rh],
      ]);
      break;
    case 'ba-down':
      poly([
        [x + rw * 0.25, y], [x + rw * 0.75, y], [x + rw * 0.75, y + rh * 0.62],
        [x + rw, y + rh * 0.62], [cx, y + rh], [x, y + rh * 0.62], [x + rw * 0.25, y + rh * 0.62],
      ]);
      break;
    case 'ba-lr':
      poly([
        [x, cy], [x + rw * 0.24, y + rh * 0.15], [x + rw * 0.24, y + rh * 0.35],
        [x + rw * 0.76, y + rh * 0.35], [x + rw * 0.76, y + rh * 0.15], [x + rw, cy],
        [x + rw * 0.76, y + rh * 0.85], [x + rw * 0.76, y + rh * 0.65],
        [x + rw * 0.24, y + rh * 0.65], [x + rw * 0.24, y + rh * 0.85],
      ]);
      break;
    case 'ba-ud':
      poly([
        [cx, y], [x + rw * 0.85, y + rh * 0.24], [x + rw * 0.65, y + rh * 0.24],
        [x + rw * 0.65, y + rh * 0.76], [x + rw * 0.85, y + rh * 0.76], [cx, y + rh],
        [x + rw * 0.15, y + rh * 0.76], [x + rw * 0.35, y + rh * 0.76],
        [x + rw * 0.35, y + rh * 0.24], [x + rw * 0.15, y + rh * 0.24],
      ]);
      break;
    case 'ba-chevron':
      poly([[x, y], [x + rw * 0.7, y], [x + rw, cy], [x + rw * 0.7, y + rh], [x, y + rh], [x + rw * 0.3, cy]]);
      break;
    case 'ba-quad':
    case 'compass':
    case 'star-4':
      poly(createStarPoints(cx, cy, Math.min(rw, rh) / 2, Math.min(rw, rh) * 0.2, 4));
      break;
    case 'star-5':
      poly(createStarPoints(cx, cy, Math.min(rw, rh) / 2, Math.min(rw, rh) * 0.22, 5));
      break;
    case 'star-6':
      poly(createStarPoints(cx, cy, Math.min(rw, rh) / 2, Math.min(rw, rh) * 0.28, 6));
      break;
    case 'star-7':
      poly(createStarPoints(cx, cy, Math.min(rw, rh) / 2, Math.min(rw, rh) * 0.28, 7));
      break;
    case 'star-8':
    case 'explosion-1':
      poly(createStarPoints(cx, cy, Math.min(rw, rh) / 2, Math.min(rw, rh) * 0.28, 8));
      break;
    case 'star-16':
    case 'explosion-2':
    case 'gear':
    case 'sun':
      poly(createStarPoints(cx, cy, Math.min(rw, rh) / 2, Math.min(rw, rh) * 0.32, 16));
      break;
    case 'co-rect':
    case 'co-round':
    case 'co-oval':
      poly([
        [x, y], [x + rw, y], [x + rw, y + rh * 0.72], [x + rw * 0.45, y + rh * 0.72],
        [x + rw * 0.2, y + rh], [x + rw * 0.26, y + rh * 0.72], [x, y + rh * 0.72],
      ]);
      break;
    case 'fc-terminator':
      ctx.roundRect(x, y + rh * 0.15, rw, rh * 0.7, rh * 0.35);
      break;
    case 'fc-document':
    case 'fc-multi-doc':
    case 'banner-wave':
      ctx.moveTo(x, y);
      ctx.lineTo(x + rw, y);
      ctx.lineTo(x + rw, y + rh * 0.8);
      ctx.quadraticCurveTo(x + rw * 0.75, y + rh * 0.65, cx, y + rh * 0.85);
      ctx.quadraticCurveTo(x + rw * 0.25, y + rh * 1.05, x, y + rh * 0.82);
      ctx.closePath();
      break;
    case 'fc-manual-input':
      poly([[x, y + rh * 0.25], [x + rw, y], [x + rw, y + rh], [x, y + rh]]);
      break;
    case 'fc-manual-op':
      poly([[x, y], [x + rw, y], [x + rw * 0.82, y + rh], [x + rw * 0.18, y + rh]]);
      break;
    case 'fc-offpage':
      poly([[x, y], [x + rw, y], [x + rw, y + rh * 0.65], [cx, y + rh], [x, y + rh * 0.65]]);
      break;
    case 'fc-merge':
      poly([[x, y], [x + rw, y], [cx, y + rh]]);
      break;
    case 'fc-collate':
      poly([[x, y], [x + rw, y], [x, y + rh], [x + rw, y + rh]]);
      break;
    case 'fc-sort':
      poly([[cx, y], [x + rw, cy], [x, cy], [cx, y], [x, cy], [cx, y + rh], [x + rw, cy]]);
      break;
    default:
      ctx.roundRect(x, y, rw, rh, 6);
      break;
  }

  return true;
}

function applyTextureStyle(
  ctx: CanvasRenderingContext2D,
  style: TextureStyle,
  colorOrPattern: string,
  mode: 'fill' | 'stroke',
  strokeWidth: number
): void {
  const patternScale = getPatternScaleFromPenSize(strokeWidth);
  const resolved = resolveCanvasFillStyle(ctx, colorOrPattern, patternScale);
  const baseHex = resolveBaseHexColor(colorOrPattern);

  if (mode === 'fill') {
    ctx.fillStyle = resolved;
  } else {
    ctx.strokeStyle = resolved;
    ctx.lineWidth = strokeWidth;
  }

  switch (style) {
    case 'solid':
      ctx.globalAlpha = 1;
      break;
    case 'marker':
      ctx.globalAlpha = 0.55;
      break;
    case 'watercolor':
      ctx.globalAlpha = 0.35;
      ctx.shadowColor = baseHex;
      ctx.shadowBlur = 4;
      break;
    case 'crayon':
    case 'naturalPencil': {
      ctx.globalAlpha = style === 'crayon' ? 0.82 : 0.68;
      if (mode === 'stroke') {
        ctx.setLineDash([Math.max(2, strokeWidth), 1.5]);
      }
      break;
    }
    case 'oil':
      ctx.globalAlpha = 0.92;
      if (mode === 'stroke') {
        ctx.lineWidth = strokeWidth * 1.25;
      }
      break;
    default:
      break;
  }
}

export function renderShapeToCanvas(
  shapeId: string,
  width: number,
  height: number,
  outlineStyle: TextureStyle,
  fillStyle: TextureStyle,
  strokeWidth: number,
  color1: string,
  color2: string
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(8, Math.round(width));
  c.height = Math.max(8, Math.round(height));
  const ctx = c.getContext('2d')!;
  const pad = Math.max(4, Math.ceil(strokeWidth / 2) + 2);

  ctx.save();
  const isFillable = traceShapePath(ctx, shapeId, c.width, c.height, pad);

  if (isFillable && fillStyle !== 'none') {
    ctx.save();
    applyTextureStyle(ctx, fillStyle, color2, 'fill', strokeWidth);
    ctx.fill();
    ctx.restore();
  }

  if (outlineStyle !== 'none') {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    applyTextureStyle(ctx, outlineStyle, color1, 'stroke', Math.max(1, strokeWidth));
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  return c;
}
