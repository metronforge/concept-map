import type { LayoutProblem } from "../problem.js";
import type { LayoutResult } from "../types.js";
import { crossRelations } from "./cross.js";
import { normalizeRelations } from "./normalize.js";
import { arrowObjective } from "./objective.js";
import { optimiseArrows } from "./optimise.js";
import { followSketchOrder } from "./sketch-order.js";

/** Propose certified cross-axis positions after engine placement. Rank
 * coordinates stay fixed; boxes sharing a rank follow their sketch pins.
 * Routing and quality inspection decide separately whether to use the result.
 */
export function sketchPlacement(
  problem: LayoutProblem,
  original: LayoutResult,
  minimum?: number,
  sketchOrder = true,
): LayoutResult["nodes"] | null {
  const direction = problem.constraints.find((c) => c.kind === "direction");
  const cross = direction?.direction === "right" ? 1 : 0;
  const system = crossRelations(problem, original.nodes, 16, minimum);
  if (sketchOrder && !followSketchOrder(problem, original.nodes, system, cross))
    return null;
  const graph = normalizeRelations(system);
  const terms = arrowObjective(problem, graph);
  if (!terms.length) return null;
  try {
    const optimum = optimiseArrows(graph, terms, [
      0,
      ...graph.variables.map((id) =>
        id === "$cross-origin" ? 0 : original.nodes[id][cross] * 64,
      ),
    ]);
    if (!optimum) return null;
    return Object.fromEntries(
      graph.variables.slice(1).map((id, i) => {
        const box = [...original.nodes[id]] as LayoutResult["nodes"][string];
        box[cross] = optimum.positions[i + 2] / 64;
        return [id, box];
      }),
    );
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes("objective pivot limit")
    )
      return null;
    throw error;
  }
}
