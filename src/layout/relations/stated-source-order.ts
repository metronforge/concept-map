import { solveAxis } from "./stated-axis.js";
import type { AxisSearch } from "./stated-axis.js";
import type { Box } from "./stated-types.js";
import { axisIndex } from "./stated-types.js";

type Outcome = ReturnType<typeof solveAxis>;

/** Boxes with this axis coordinate replaced where `at` gives one. */
export function movedBoxes(
  boxes: Record<string, Box>,
  axis: "x" | "y",
  at: ReadonlyMap<string, number>,
): Record<string, Box> {
  const i = axisIndex(axis);
  return Object.fromEntries(
    Object.entries(boxes).map(([id, box]) => {
      const value = at.get(id);
      if (value === undefined) return [id, box];
      const next: [number, number, number, number] = [...box];
      next[i] = value;
      return [id, next];
    }),
  );
}

/** The engine's order is a branch assumption, not a source fact. When it
 * conflicts with the source rows and a checked placement of the source rows
 * alone exists, try once more with the order read from that placement: it
 * cannot conflict with the source rows, and non-overlap stays a final check.
 * The result moves every box the source placement moved. */
export function solveFromSource(search: AxisSearch, first: Outcome): Outcome {
  if (first.status !== "branch" || !first.source) return first;
  const source = first.source;
  const retry = solveAxis({
    ...search,
    options: {
      ...search.options,
      boxes: movedBoxes(search.options.boxes, search.options.axis, source),
      released: new Set(search.options.released),
      deferred: new Set(),
    },
  });
  if (retry.status !== "placed") return first;
  return {
    status: "placed",
    positions: new Map([...source, ...retry.positions]),
  };
}
