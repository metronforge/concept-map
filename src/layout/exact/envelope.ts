import type { SourceMap } from "../../schema.js";
import type { RouteRefinement } from "../inspect-routes.js";
import { fontTableMeasurer, measureLabel } from "../measure.js";
import type { Measurer } from "../ports.js";
import type { LayoutProblem } from "../problem.js";
import { exactTicks } from "../relations/space.js";

/** Two pins and a two-axis intermediate point determine six coordinates.
 * A fourth facing-minimum row exercises mixed feasibility. */
export function exactSlice(
  map: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
  refinement?: RouteRefinement,
) {
  const hints = map.layout?.hints;
  if (
    !hints ||
    (hints.length !== 3 && hints.length !== 4) ||
    problem.nodes.length !== 3 ||
    problem.groups.length > 0 ||
    problem.edges.length > 0 ||
    refinement ||
    measurer !== fontTableMeasurer ||
    measurer.measure !== measureLabel
  )
    return undefined;
  return exactHints(hints);
}

function exactHints(hints: NonNullable<SourceMap["layout"]>["hints"]) {
  const pins = new Set<string>();
  let between: Extract<(typeof hints)[number], { kind: "between" }> | undefined;
  let minimum = false;
  for (const hint of hints) {
    if (hint.strength !== "required") return undefined;
    if (hint.kind === "pin") {
      if (
        pins.has(hint.node) ||
        hint.at.some((value) => exactTicks(2 * value) === undefined)
      )
        return undefined;
      pins.add(hint.node);
    } else if (hint.kind === "between" && !between && hint.axes.length === 2) {
      between = hint;
    } else if (hint.kind === "relation" && !hint.exact && !minimum) {
      minimum = true;
    } else {
      return undefined;
    }
  }
  if (!between || pins.size !== 2 || !between.of.every((id) => pins.has(id)))
    return undefined;
  if (pins.has(between.node)) return undefined;
  return { kind: minimum ? "mixed" : "grid", node: between.node } as const;
}
