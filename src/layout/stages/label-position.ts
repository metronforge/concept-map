import type { LabelSize, LayoutBox, LayoutPoint } from "../types.js";
import {
  labelCandidates,
  labelCost,
  type Segment,
} from "./label-candidates.js";
import { labelBox } from "./number-placement.js";

/** The cheapest place that reduces the contacts, or the present one. */
export function position(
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

export function insideViewport(
  [x, y, w, h]: LayoutBox,
  [left, top, width, height]: LayoutBox,
) {
  return (
    x >= left && y >= top && x + w <= left + width && y + h <= top + height
  );
}
