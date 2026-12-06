import type { ResolvedMap } from "../../schema.js";
import { viewport } from "../../schema/viewport.js";
import { polylines } from "./paths.js";
import type { Drawn } from "./drawn.js";
import type { Rect, Vec } from "./plane.js";

/** Objects crossing a display boundary; geometry stays in mathematical coordinates. */
export function viewportDefects(map: ResolvedMap, shapes: Drawn): string[] {
  const [x, y, w, h] = viewport(map.viewBox);
  const inside = ([px, py]: Vec) =>
    px >= x && py >= y && px <= x + w && py <= y + h;
  const defects: string[] = [];
  const box = (id: string, [bx, by, bw, bh]: Rect) => {
    if (!inside([bx, by]) || !inside([bx + bw, by + bh])) defects.push(id);
  };
  for (const node of shapes.nodes) box(`node:${node.id}`, node.box);
  for (const label of shapes.labels) box(`label:${label.id}`, label.box);
  for (const edge of shapes.edges)
    if (
      polylines(map.edges[edge.id].path, true, true).some((line) =>
        line.some((p) => !inside(p)),
      )
    )
      defects.push(`line:${edge.id}`);
  for (const step of [...shapes.steps, ...shapes.nodeSteps]) {
    const [sx, sy] = step.at,
      r = shapes.radius;
    box(step.id, [sx - r, sy - r, 2 * r, 2 * r]);
  }
  // Rendering anchors one fixed-radius circle to the first referenced node.
  for (const [number, ids] of Object.entries(map.callouts)) {
    const node = map.nodes[ids[0]];
    if (!node) continue;
    const [cx, cy] = node.box;
    box(`callout:${number}`, [cx - 4, cy - 4, 16, 16]);
  }
  for (const [id, frame] of Object.entries(map.frames))
    box(`frame:${id}`, frame.box);
  for (const [id, lane] of Object.entries(map.lanes))
    box(`lane:${id}`, [lane.x ?? x + 6, lane.y, lane.w ?? w - 12, lane.h]);
  return defects;
}
