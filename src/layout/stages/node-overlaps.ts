import type { ResolvedMap } from "../../schema.js";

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
  const boxes = Object.entries(resolved.nodes).flatMap(([id, node]) =>
    node.box ? [[id, node.box] as const] : [],
  );
  const overlaps: NodeOverlap[] = [];
  boxes.forEach(([a, [ax, ay, aw, ah]], i) => {
    for (const [b, [bx, by, bw, bh]] of boxes.slice(i + 1)) {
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
