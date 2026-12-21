import type { ResolvedMap } from "../../schema.js";
import type { Drawn } from "./drawn.js";

/** Half a grid step: edges that touch, or overlap by less, are not defects. */
export const OVERLAP_TOLERANCE = 1 / 128;

/** Two boxes that share an area wider and taller than the tolerance. */
export interface NodeOverlap {
  /** Node ids in map order. */
  pair: [string, string];
  /** The shared area: `[x, y, width, height]`. */
  box: [number, number, number, number];
}

/** Every pair of node boxes that overlaps, computed from the drawing alone. */
export function nodeOverlaps(resolved: ResolvedMap): NodeOverlap[] {
  return boxOverlaps(
    Object.entries(resolved.nodes).map(([id, { box }]) => ({ id, box })),
  );
}

/** Use the same intersection and tolerance for rectangles and occupied bounds. */
export function boxOverlaps(boxes: Drawn["nodes"]): NodeOverlap[] {
  const overlaps: NodeOverlap[] = [];
  boxes.forEach(({ id: a, box: [ax, ay, aw, ah] }, i) => {
    for (const {
      id: b,
      box: [bx, by, bw, bh],
    } of boxes.slice(i + 1)) {
      const x = Math.max(ax, bx);
      const y = Math.max(ay, by);
      const w = Math.min(ax + aw, bx + bw) - x;
      const h = Math.min(ay + ah, by + bh) - y;
      if (w > OVERLAP_TOLERANCE && h > OVERLAP_TOLERANCE)
        overlaps.push({ pair: [a, b], box: [x, y, w, h] });
    }
  });
  return overlaps;
}
