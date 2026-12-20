import { occupiedExtents, type NodeTextMeasurer } from "../occupied-extent.js";
import { TEXT } from "../node-attachments.js";
import type { ResolvedMap } from "../../schema.js";
import { viewport } from "../../schema/viewport.js";
import { polylines } from "./paths.js";
import type { Drawn } from "./drawn.js";
import type { Rect, Vec } from "./plane.js";

/** Objects crossing a display boundary; geometry stays in mathematical coordinates. */
export function viewportDefects(
  map: ResolvedMap,
  shapes: Drawn,
  size = TEXT,
  nodeText?: NodeTextMeasurer,
): string[] {
  return viewportFromExtents(map, shapes, occupiedExtents(map, size, nodeText));
}

export function viewportFromExtents(
  map: ResolvedMap,
  shapes: Drawn,
  extents: ReturnType<typeof occupiedExtents>,
): string[] {
  const [x, y, w, h] = viewport(map.viewBox);
  const inside = ([px, py]: Vec) =>
    px >= x && py >= y && px <= x + w && py <= y + h;
  const defects: string[] = [];
  const outside = ([bx, by, bw, bh]: Rect) =>
    !inside([bx, by]) || !inside([bx + bw, by + bh]);
  const box = (id: string, bounds: Rect) => {
    if (outside(bounds)) defects.push(id);
  };
  for (const extent of Object.values(extents)) {
    if (!outside(extent.box)) continue;
    for (const part of extent.parts) box(part.id, part.box);
  }
  for (const label of shapes.labels) box(`label:${label.id}`, label.box);
  for (const edge of shapes.edges)
    if (
      polylines(map.edges[edge.id].path, true, true).some((line) =>
        line.some((p) => !inside(p)),
      )
    )
      defects.push(`line:${edge.id}`);
  for (const step of shapes.steps) {
    const [sx, sy] = step.at,
      r = shapes.radius;
    box(step.id, [sx - r, sy - r, 2 * r, 2 * r]);
  }
  for (const [id, frame] of Object.entries(map.frames))
    box(`frame:${id}`, frame.box);
  for (const [id, lane] of Object.entries(map.lanes))
    box(`lane:${id}`, [lane.x ?? x + 6, lane.y, lane.w ?? w - 12, lane.h]);
  return defects;
}
