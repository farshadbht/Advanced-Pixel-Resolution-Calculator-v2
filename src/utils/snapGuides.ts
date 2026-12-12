import { EditorLayer, Rect } from '../types/editor';

export interface SnapTargets {
  x: number[];
  y: number[];
}

export interface SnapGuidesState {
  x: number[];
  y: number[];
}

export type SnapHandleDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export function collectSnapTargets(
  canvasWidth: number,
  canvasHeight: number,
  layers: EditorLayer[],
  excludeLayerIds: string[] = []
): SnapTargets {
  const xSet = new Set<number>([0, canvasWidth]);
  const ySet = new Set<number>([0, canvasHeight]);

  for (const layer of layers) {
    if (!layer.visible || excludeLayerIds.includes(layer.id)) continue;
    xSet.add(Math.round(layer.x));
    xSet.add(Math.round(layer.x + layer.width));
    ySet.add(Math.round(layer.y));
    ySet.add(Math.round(layer.y + layer.height));
  }

  return {
    x: Array.from(xSet),
    y: Array.from(ySet),
  };
}

export function snapMoveRect(
  rect: Rect,
  targets: SnapTargets,
  threshold: number,
  disabled: boolean
): { rect: Rect; guides: SnapGuidesState } {
  if (disabled || threshold <= 0) {
    return { rect, guides: { x: [], y: [] } };
  }

  let bestDx: number | null = null;
  let bestAbsDx = threshold + 0.0001;
  const left = rect.x;
  const right = rect.x + rect.width;

  for (const tx of targets.x) {
    const dLeft = tx - left;
    if (Math.abs(dLeft) < bestAbsDx) {
      bestAbsDx = Math.abs(dLeft);
      bestDx = dLeft;
    }
    const dRight = tx - right;
    if (Math.abs(dRight) < bestAbsDx) {
      bestAbsDx = Math.abs(dRight);
      bestDx = dRight;
    }
  }

  let bestDy: number | null = null;
  let bestAbsDy = threshold + 0.0001;
  const top = rect.y;
  const bottom = rect.y + rect.height;

  for (const ty of targets.y) {
    const dTop = ty - top;
    if (Math.abs(dTop) < bestAbsDy) {
      bestAbsDy = Math.abs(dTop);
      bestDy = dTop;
    }
    const dBottom = ty - bottom;
    if (Math.abs(dBottom) < bestAbsDy) {
      bestAbsDy = Math.abs(dBottom);
      bestDy = dBottom;
    }
  }

  const nextX = bestDx !== null ? Math.round(rect.x + bestDx) : rect.x;
  const nextY = bestDy !== null ? Math.round(rect.y + bestDy) : rect.y;

  const guidesX: number[] = [];
  if (bestDx !== null) {
    for (const tx of targets.x) {
      if (Math.abs(tx - nextX) < 0.5 || Math.abs(tx - (nextX + rect.width)) < 0.5) {
        guidesX.push(tx);
      }
    }
  }

  const guidesY: number[] = [];
  if (bestDy !== null) {
    for (const ty of targets.y) {
      if (Math.abs(ty - nextY) < 0.5 || Math.abs(ty - (nextY + rect.height)) < 0.5) {
        guidesY.push(ty);
      }
    }
  }

  return {
    rect: { ...rect, x: nextX, y: nextY },
    guides: { x: guidesX, y: guidesY },
  };
}

export function snapResizeEdges(
  rect: Rect,
  dir: SnapHandleDir,
  targets: SnapTargets,
  threshold: number,
  disabled: boolean
): { rect: Rect; guides: SnapGuidesState } {
  if (disabled || threshold <= 0) {
    return { rect, guides: { x: [], y: [] } };
  }

  let x1 = rect.x;
  let y1 = rect.y;
  let x2 = rect.x + rect.width;
  let y2 = rect.y + rect.height;

  const guidesX: number[] = [];
  const guidesY: number[] = [];

  if (dir.includes('w')) {
    let bestTarget: number | null = null;
    let bestAbs = threshold + 0.0001;
    for (const tx of targets.x) {
      if (tx > x2 - 4) continue;
      const d = Math.abs(tx - x1);
      if (d < bestAbs) {
        bestAbs = d;
        bestTarget = tx;
      }
    }
    if (bestTarget !== null) {
      x1 = bestTarget;
      guidesX.push(bestTarget);
    }
  } else if (dir.includes('e')) {
    let bestTarget: number | null = null;
    let bestAbs = threshold + 0.0001;
    for (const tx of targets.x) {
      if (tx < x1 + 4) continue;
      const d = Math.abs(tx - x2);
      if (d < bestAbs) {
        bestAbs = d;
        bestTarget = tx;
      }
    }
    if (bestTarget !== null) {
      x2 = bestTarget;
      guidesX.push(bestTarget);
    }
  }

  if (dir.includes('n')) {
    let bestTarget: number | null = null;
    let bestAbs = threshold + 0.0001;
    for (const ty of targets.y) {
      if (ty > y2 - 4) continue;
      const d = Math.abs(ty - y1);
      if (d < bestAbs) {
        bestAbs = d;
        bestTarget = ty;
      }
    }
    if (bestTarget !== null) {
      y1 = bestTarget;
      guidesY.push(bestTarget);
    }
  } else if (dir.includes('s')) {
    let bestTarget: number | null = null;
    let bestAbs = threshold + 0.0001;
    for (const ty of targets.y) {
      if (ty < y1 + 4) continue;
      const d = Math.abs(ty - y2);
      if (d < bestAbs) {
        bestAbs = d;
        bestTarget = ty;
      }
    }
    if (bestTarget !== null) {
      y2 = bestTarget;
      guidesY.push(bestTarget);
    }
  }

  return {
    rect: {
      x: Math.round(x1),
      y: Math.round(y1),
      width: Math.max(4, Math.round(x2 - x1)),
      height: Math.max(4, Math.round(y2 - y1)),
    },
    guides: { x: guidesX, y: guidesY },
  };
}

export function snapPointToTargets(
  pt: { x: number; y: number },
  targets: SnapTargets,
  threshold: number,
  disabled: boolean
): { point: { x: number; y: number }; guides: SnapGuidesState } {
  if (disabled || threshold <= 0) {
    return { point: pt, guides: { x: [], y: [] } };
  }

  let sx = pt.x;
  let sy = pt.y;
  const guidesX: number[] = [];
  const guidesY: number[] = [];

  let bestAbsX = threshold + 0.0001;
  let bestTx: number | null = null;
  for (const tx of targets.x) {
    const d = Math.abs(tx - pt.x);
    if (d < bestAbsX) {
      bestAbsX = d;
      bestTx = tx;
    }
  }
  if (bestTx !== null) {
    sx = bestTx;
    guidesX.push(bestTx);
  }

  let bestAbsY = threshold + 0.0001;
  let bestTy: number | null = null;
  for (const ty of targets.y) {
    const d = Math.abs(ty - pt.y);
    if (d < bestAbsY) {
      bestAbsY = d;
      bestTy = ty;
    }
  }
  if (bestTy !== null) {
    sy = bestTy;
    guidesY.push(bestTy);
  }

  return {
    point: { x: sx, y: sy },
    guides: { x: guidesX, y: guidesY },
  };
}
