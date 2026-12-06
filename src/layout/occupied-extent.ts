import type { ResolvedMap } from "../schema.js";
import type { LayoutBox } from "./types.js";
import { bounds } from "./geometry.js";
import { nodeStepAnchors, STEP_RADIUS, TEXT } from "./node-attachments.js";

type Part = { id: string; box: LayoutBox };
interface OccupiedExtent {
  /** Union of the attachment rectangle and every reachable attached element. */
  box: LayoutBox;
  /** Individual shapes preserve diagnostic ids for hand drawings. */
  parts: Part[];
}

/** Node geometry at a displayed text size; arrow attachment boxes stay intact. */
export function occupiedExtents(
  map: ResolvedMap,
  size: number,
): Record<string, OccupiedExtent> {
  const parts: Record<string, Part[]> = Object.fromEntries(
    Object.entries(map.nodes).map(([id, node]) => [
      id,
      [{ id: `node:${id}`, box: node.box }],
    ]),
  );
  const circle = (node: string, id: string, x: number, y: number, r: number) =>
    parts[node].push({ id, box: [x - r, y - r, 2 * r, 2 * r] });
  for (const step of nodeStepAnchors(map, size))
    circle(step.node, step.id, ...step.at, (STEP_RADIUS / TEXT) * size);
  for (const [number, ids] of Object.entries(map.callouts)) {
    const node = map.nodes[ids[0]];
    if (!node) continue;
    const [x, y] = node.box;
    circle(ids[0], `callout:${number}`, x + 4, y + 4, 8);
  }
  return Object.fromEntries(
    Object.entries(parts).map(([id, shapes]) => [
      id,
      { box: bounds(shapes.map((part) => part.box)), parts: shapes },
    ]),
  );
}
