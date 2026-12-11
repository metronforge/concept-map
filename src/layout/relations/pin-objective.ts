import type { LayoutProblem } from "../problem.js";
import type { RelationGraph } from "../math/types.js";

/** Measure centre-to-pin distance against the graph's fixed zero vertex. */
export function pinObjective(
  problem: Pick<LayoutProblem, "edges" | "constraints">,
  graph: RelationGraph,
  axis: 0 | 1,
  prefix = "",
) {
  const vertices = new Map(graph.variables.map((id, i) => [id, i + 1]));
  return problem.constraints.flatMap((hint) => {
    if (hint.kind !== "pin" || hint.strength !== "preferred") return [];
    const from = vertices.get(`${prefix}${hint.node}`)!;
    const offset = -Math.round(
      hint.position[axis] * 64 - graph.sizes[from - 1] / 2,
    );
    if (!Number.isSafeInteger(offset))
      throw new RangeError(
        "Preferred pin offset exceeds the exact integer range",
      );
    return [{ from, to: 0, weight: 1, offset }];
  });
}
