import type { NodeTextMeasurer } from "../occupied-extent.js";
import { viewport } from "../../schema/viewport.js";
import type { ResolvedMap } from "../../schema.js";
import type { LayoutPoint, LayoutBox, LabelSize } from "../types.js";
import { rectGap } from "./plane.js";
import { contactReduction, lineGaps } from "./contact-reduction.js";
import {
  labelCandidates,
  labelCost,
  type Segment,
} from "./label-candidates.js";
import { TEXT } from "./drawn.js";
import { labelObstacles } from "./label-obstacles.js";
import { labelBox } from "./number-placement.js";

/** Keep clear labels; reduce overlaps without introducing or deepening any. */
export function placeLabels(
  map: ResolvedMap,
  fixed: ReadonlySet<string> = new Set(),
  measure?: NodeTextMeasurer,
  textSize = TEXT,
  margin?: number,
): ResolvedMap {
  // Every move reduces an integer penetration sum without worsening any gap,
  // so the initial finite sum bounds the number of successful passes.
  let current = map;
  for (;;) {
    const next = placeLabelPass(current, fixed, measure, textSize, margin);
    if (
      Object.keys(next.edges).every(
        (id) => next.edges[id] === current.edges[id],
      )
    )
      return next;
    current = next;
  }
}

function placeLabelPass(
  map: ResolvedMap,
  fixed: ReadonlySet<string>,
  measure?: NodeTextMeasurer,
  textSize = TEXT,
  margin?: number,
): ResolvedMap {
  const fields = labelObstacles(map, measure, textSize);
  const gaps = lineGaps(Object.values(fields.lines).flat());
  const edges = { ...map.edges };
  for (const [id, box] of Object.entries(fields.boxes)) {
    if (fixed.has(`label:${id}`)) continue;
    const obstacles = fields.nodes.concat(otherValues(fields.boxes, id));
    const contacts = reductions(box, obstacles, gaps);
    const edge = map.edges[id];
    const size = map.measurement!.labels[id];
    if (
      !contacts &&
      insideViewport(box, viewport(map.viewBox)) &&
      !requiredPinStepContact(map, edge.label!.at, size, box, fields.nodePoints)
    )
      continue;
    const at = position(
      edge.label!.at,
      viewport(map.viewBox),
      contacts ?? (() => 0),
      clearMove(fields, size, margin),
      size,
      obstacles,
      fields.lines[id],
      otherValues(fields.lines, id).flat(),
    );
    if (at === edge.label!.at) continue;
    edges[id] = { ...edge, label: { ...edge.label!, at } };
    fields.boxes[id] = labelBox(at, size, 0);
  }
  return { ...map, edges };
}

function reductions(
  box: LayoutBox,
  obstacles: LayoutBox[],
  gaps: ReturnType<typeof lineGaps>,
) {
  return contactReduction(box, [
    ...obstacles.map((o) => (b: LayoutBox) => rectGap(b, o)),
    ...gaps,
  ]);
}

// The 1/64-unit penetration grid orders repairs. It is not a visual gap.
function clearMove(
  fields: ReturnType<typeof labelObstacles>,
  size: LabelSize,
  margin?: number,
) {
  if (margin === undefined) return fields.steps;
  const gap = margin + (size.uncertainty ?? 0);
  return (box: LayoutBox, paint: LayoutBox) =>
    fields.steps(box, paint) &&
    fields.nodes.every((node) => rectGap(paint, node) >= gap);
}

function requiredPinStepContact(
  map: ResolvedMap,
  at: LayoutPoint,
  size: LabelSize,
  box: LayoutBox,
  steps: (box: LayoutBox, paint: LayoutBox) => boolean,
) {
  if (
    !map.layout?.hints.some(
      (h) => h.kind === "pin" && h.strength === "required",
    )
  )
    return false;
  const paint = labelBox(at, size, size.padding ?? 0);
  return !steps(box, paint);
}

function position(
  at: LayoutPoint,
  viewBox: LayoutBox,
  contacts: (box: LayoutBox) => number,
  steps: (box: LayoutBox, paint: LayoutBox) => boolean,
  size: LabelSize,
  obstacles: LayoutBox[],
  own: Segment[],
  other: Segment[],
): LayoutPoint {
  const box = labelBox(at, size, 0);
  let best = at;
  let cost = Infinity;
  const limit = Math.hypot(viewBox[2], viewBox[3]);
  for (const point of labelCandidates(box, own, limit, obstacles)) {
    const baseline = candidateBaseline(point, box, at, size, viewBox);
    // Judge the geometry reconstructed from the baseline we will store.
    const candidate = labelBox(baseline, size, 0);
    if (Math.hypot(candidate[0] - box[0], candidate[1] - box[1]) >= cost)
      continue;
    if (!insideViewport(candidate, viewBox)) continue;
    const paint = labelBox(baseline, size, size.padding ?? 0);
    const remaining = contacts(candidate);
    if (!Number.isFinite(remaining) || !steps(candidate, paint)) continue;
    const next =
      remaining * 8 * limit + labelCost(candidate, box, own, other, limit);
    if (next < cost) {
      cost = next;
      best = baseline;
    }
  }
  return best;
}

function candidateBaseline(
  [cx, cy]: LayoutPoint,
  box: LayoutBox,
  at: LayoutPoint,
  size: LabelSize,
  viewBox: LayoutBox,
): LayoutPoint {
  const padding = size.padding ?? 0;
  const x = Math.max(
    viewBox[0] + padding,
    Math.min(viewBox[0] + viewBox[2] - box[2] - padding, cx),
  );
  const y = Math.max(
    viewBox[1] + padding,
    Math.min(viewBox[1] + viewBox[3] - box[3] - padding, cy),
  );
  return [at[0] + x - box[0], at[1] + y - box[1]];
}

function otherValues<T>(values: Record<string, T>, id: string): T[] {
  return Object.entries(values)
    .filter(([key]) => key !== id)
    .map(([, value]) => value);
}

function insideViewport(
  [x, y, w, h]: LayoutBox,
  [left, top, width, height]: LayoutBox,
) {
  return (
    x >= left && y >= top && x + w <= left + width && y + h <= top + height
  );
}
