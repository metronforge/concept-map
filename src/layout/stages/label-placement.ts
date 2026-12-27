import type { NodeTextMeasurer } from "../occupied-extent.js";
import { viewport } from "../../schema/viewport.js";
import type { ResolvedMap } from "../../schema.js";
import type { LayoutPoint, LayoutBox, LabelSize } from "../types.js";
import { rectGap } from "./plane.js";
import { contactReduction, lineGaps } from "./contact-reduction.js";
import { insideViewport, position } from "./label-position.js";
import { TEXT } from "./drawn.js";
import { labelObstacles } from "./label-obstacles.js";
import { labelBox } from "./number-placement.js";
import { occupiedHeadingExtents } from "../heading-extents.js";

/** Keep clear labels; reduce overlaps without introducing or deepening any. */
export function placeLabels(
  map: ResolvedMap,
  fixed: ReadonlySet<string> = new Set(),
  measure?: NodeTextMeasurer,
  textSize = TEXT,
  margin?: number,
): ResolvedMap {
  const placed = settle(map, fixed, [], measure, textSize, margin);
  // Headings come second: a label may leave a heading, but never for a place
  // that is worse for a box, an arrow or another label.
  const headings = occupiedHeadingExtents(placed, placed).map(
    ({ text }) => text.box,
  );
  return headings.length
    ? settle(placed, fixed, headings, measure, textSize, margin)
    : placed;
}

function settle(
  map: ResolvedMap,
  fixed: ReadonlySet<string>,
  headings: LayoutBox[],
  measure?: NodeTextMeasurer,
  textSize = TEXT,
  margin?: number,
): ResolvedMap {
  // Every move reduces an integer penetration sum without worsening any gap,
  // so the initial finite sum bounds the number of successful passes.
  let current = map;
  for (;;) {
    const next = placeLabelPass(
      current,
      fixed,
      headings,
      measure,
      textSize,
      margin,
    );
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
  headings: LayoutBox[],
  measure?: NodeTextMeasurer,
  textSize = TEXT,
  margin?: number,
): ResolvedMap {
  const fields = labelObstacles(map, measure, textSize);
  const gaps = lineGaps(Object.values(fields.lines).flat());
  const boxes = fields.nodes.concat(headings);
  const edges = { ...map.edges };
  for (const [id, box] of Object.entries(fields.boxes)) {
    if (fixed.has(`label:${id}`)) continue;
    const obstacles = boxes.concat(otherValues(fields.boxes, id));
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

function otherValues<T>(values: Record<string, T>, id: string): T[] {
  return Object.entries(values)
    .filter(([key]) => key !== id)
    .map(([, value]) => value);
}
