import type { SourceMap } from "../../schema.js";
import type { RouteRefinement } from "../inspect-routes.js";
import { fontTableMeasurer, measureLabel } from "../measure.js";
import type { Measurer } from "../ports.js";
import type { LayoutProblem } from "../problem.js";
import { exactTicks } from "../relations/space.js";

const maxNodes = 12;
const maxHints = 32;

export function eligibleDifference(
  map: SourceMap,
  problem: LayoutProblem,
  measurer: Measurer,
  refinement?: RouteRefinement,
): boolean {
  const hints = map.layout?.hints;
  if (
    !hints ||
    hints.length > maxHints ||
    !problem.nodes.length ||
    problem.nodes.length > maxNodes ||
    problem.groups.length > 0 ||
    problem.edges.length > 0 ||
    refinement ||
    measurer !== fontTableMeasurer ||
    measurer.measure !== measureLabel
  )
    return false;
  const pinned = new Set<string>();
  let relative = false;
  for (const hint of hints) {
    if (hint.strength !== "required") return false;
    if (hint.kind === "pin") {
      if (
        pinned.has(hint.node) ||
        hint.at.some((value) => exactTicks(value) === undefined)
      )
        return false;
      pinned.add(hint.node);
    } else if (hint.kind === "relation" || hint.kind === "align")
      relative = true;
    else if (hint.kind !== "sameRank") return false;
  }
  return relative && problem.nodes.every(({ id }) => pinned.has(id));
}
