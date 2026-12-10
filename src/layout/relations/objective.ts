import type { LayoutProblem } from "../problem.js";
import type { RelationGraph } from "./types.js";

/** Center difference is x_from - x_to + offset, in grid ticks. */
export interface ArrowTerm {
  from: number;
  to: number;
  weight: number;
  offset: number;
}

/** Main-path arrows matter most; free return arrows matter least. */
export function arrowObjective(
  problem: Pick<LayoutProblem, "edges" | "constraints">,
  graph: RelationGraph,
): ArrowTerm[] {
  const vertices = new Map(graph.variables.map((id, i) => [id, i + 1]));
  const main = new Set(
    problem.constraints.flatMap((c) => (c.kind === "mainPath" ? c.edges : [])),
  );
  const free = new Set(
    problem.constraints.flatMap((c) => (c.kind === "free" ? [c.edge] : [])),
  );
  return problem.edges.flatMap((edge) => {
    const from = vertices.get(edge.from);
    const to = vertices.get(edge.to);
    if (from === undefined || to === undefined) return [];
    return [
      {
        from,
        to,
        weight: free.has(edge.id) ? 1 : main.has(edge.id) ? 4 : 2,
        // An odd width difference puts the true center offset halfway
        // between ticks. Ties round toward minus infinity; the error is at
        // most half a tick (1/128 drawing unit), invisible in the drawing.
        offset: Math.floor((graph.sizes[from - 1] - graph.sizes[to - 1]) / 2),
      },
    ];
  });
}

/** Exact L1 objective; integer coordinates are relation-grid ticks. */
export function objectiveCost(terms: ArrowTerm[], positions: number[]): bigint {
  return terms.reduce((cost, term) => {
    const difference =
      BigInt(positions[term.from]) -
      BigInt(positions[term.to]) +
      BigInt(term.offset);
    return (
      cost + BigInt(term.weight) * (difference < 0n ? -difference : difference)
    );
  }, 0n);
}
