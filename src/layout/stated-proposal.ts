import type { LayoutProblem } from "./problem.js";
import { gridNearest, gridUp } from "./relations/space.js";
import type { LayoutBox, LayoutResult } from "./types.js";

type Extent = readonly [number, number];
type Sizes = ReadonlyMap<string, Extent>;
type Measured = readonly { readonly id: string; readonly attachment: Extent }[];

function sizes(problem: LayoutProblem, measured?: Measured): Sizes {
  return new Map(
    measured
      ? measured.map(({ id, attachment }) => [id, attachment])
      : problem.nodes.map(({ id, width, height }) => [id, [width, height]]),
  );
}

/** Reuse proposed positions as choices. The approved attachment dimensions
 * come from the measured request, never from the candidate drawing. */
export function statedProposal(
  problem: LayoutProblem,
  proposal: LayoutResult["nodes"],
  measured?: Measured,
) {
  const approved = sizes(problem, measured);
  const entries = Object.entries(proposal);
  const changed =
    entries.length !== approved.size ||
    entries.some(([id, [, , width, height]]) => {
      const extent = approved.get(id);
      return extent?.[0] !== width || extent?.[1] !== height;
    });
  if (changed && (!measured || entries.length !== approved.size))
    return undefined;
  const boxes: [string, LayoutBox][] = [];
  for (const [id, [x, y]] of entries) {
    const extent = approved.get(id);
    if (!extent) return undefined;
    boxes.push([
      id,
      [gridNearest(x), gridNearest(y), gridUp(extent[0]), gridUp(extent[1])],
    ]);
  }
  return { boxes: Object.fromEntries(boxes), changed };
}
