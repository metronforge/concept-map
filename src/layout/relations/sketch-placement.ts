import type { LayoutProblem } from "../problem.js";
import type { LayoutResult } from "../types.js";
import { crossRelations } from "./cross.js";
import { normalizeRelations } from "./normalize.js";
import { arrowObjective } from "./objective.js";
import { optimiseArrows } from "./optimise.js";
import type { RelationSystem } from "./types.js";

function hasAlternatePath(
  relations: RelationSystem["relations"],
  index: number,
): boolean {
  const { from, to } = relations[index];
  const reached = new Set([from]);
  for (let changed = true; changed;) {
    changed = false;
    for (const [otherIndex, other] of relations.entries()) {
      if (
        otherIndex === index ||
        !reached.has(other.from) ||
        reached.has(other.to)
      )
        continue;
      reached.add(other.to);
      changed = true;
    }
  }
  return reached.has(to);
}

function followSketchOrder(
  problem: LayoutProblem,
  nodes: LayoutResult["nodes"],
  system: RelationSystem,
  cross: 0 | 1,
): void {
  const rank = 1 - cross;
  const pins = new Map(
    problem.constraints.flatMap((c) =>
      c.kind === "pin" && c.strength === "preferred"
        ? [[c.node, c.position] as const]
        : [],
    ),
  );
  for (const [index, relation] of system.relations.entries()) {
    if (!relation.id.startsWith("separate.")) continue;
    const from = pins.get(relation.from);
    const to = pins.get(relation.to);
    if (!from || !to || from[rank] !== to[rank] || from[cross] <= to[cross])
      continue;
    const a = nodes[relation.from];
    const b = nodes[relation.to];
    if (a[rank] + a[rank + 2] / 2 !== b[rank] + b[rank + 2] / 2) continue;
    if (hasAlternatePath(system.relations, index)) continue;
    system.relations[index] = {
      ...relation,
      id: `sketch.${relation.to}:${relation.from}`,
      from: relation.to,
      to: relation.from,
      size: relation.to,
    };
  }
}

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
  if (sketchOrder) followSketchOrder(problem, original.nodes, system, cross);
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
