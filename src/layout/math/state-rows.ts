/** Rows of an axis model as rows of the placement state, and back. */
import { zero, type Rational } from "./rational.js";
import type { LinearRelation } from "./linear.js";
import type { Explanation, PlacementRow, Target } from "./placement-state.js";
import type { MixedFarkasWitness, MixedGraph } from "./mixed-rows.js";

export function stateRows(graph: MixedGraph, rows: readonly LinearRelation[]) {
  const name = (vertex: number) => graph.variables[vertex - 1]!;
  const bounds = graph.edges.map<PlacementRow>(({ from, to, weight }, i) => ({
    id: `b${i}`,
    relation: "ge",
    terms: [
      ...(to ? [[name(to), 1n] as const] : []),
      ...(from ? [[name(from), -1n] as const] : []),
    ],
    bound: BigInt(weight),
  }));
  const equalities = rows.map<PlacementRow>((row, i) => ({
    id: `e${i}`,
    relation: "eq",
    terms: row.terms.map(
      ({ variable, coefficient }) => [variable, BigInt(coefficient)] as const,
    ),
    bound: BigInt(row.constant),
  }));
  return [...equalities, ...bounds];
}

/** Explanation weights in the indices of the model's proofs. */
export function witness(
  graph: MixedGraph,
  rows: readonly LinearRelation[],
  explanation: Explanation,
): MixedFarkasWitness {
  const bounds: Rational[] = graph.edges.map(() => zero);
  const equalities: Rational[] = rows.map(() => zero);
  for (const { row, weight } of explanation) {
    const index = Number(row.slice(1));
    if (row.startsWith("b")) bounds[index] = weight;
    else if (row.startsWith("e")) equalities[index] = weight;
  }
  return { bounds, equalities };
}

/** Sparse lattices need the integer lattice of the equalities, with the
 * steady coordinates held where the rational point kept them. */
export function heldRows(
  graph: MixedGraph,
  point: readonly Rational[],
  targets: readonly Target[],
  steady: ReadonlySet<string>,
): LinearRelation[] {
  return targets.flatMap(({ coordinate, target }) => {
    const value = point[graph.variables.indexOf(coordinate)]!;
    return steady.has(coordinate) &&
      value.denominator === 1n &&
      value.numerator === target
      ? [
          {
            kind: "linear" as const,
            terms: [{ variable: coordinate, coefficient: 1 }],
            constant: Number(target),
          },
        ]
      : [];
  });
}
