import { add, multiply, negate, one, ratio, zero } from "../math/rational.js";
import type { Rational } from "../math/rational.js";
import type { LinearRelation } from "../math/linear.js";
import type { RelationGraph, RelationEdge } from "./types.js";

export interface MixedGraph {
  variables: RelationGraph["variables"];
  edges: Pick<RelationEdge, "from" | "to" | "weight">[];
}

/** Weights refer to original bounds (nonnegative) and equalities (signed). */
export interface MixedFarkasWitness {
  bounds: Rational[];
  equalities: Rational[];
}

export interface MixedRow {
  cells: Rational[];
  weights: Rational[];
}

export const scaleRow = (row: MixedRow, weight: Rational): MixedRow => ({
  cells: row.cells.map((v) => multiply(v, weight)),
  weights: row.weights.map((v) => multiply(v, weight)),
});

function integer(value: number | bigint): Rational {
  if (typeof value !== "bigint" && !Number.isSafeInteger(value))
    throw new RangeError(
      "Mixed coefficients and constants must be safe integers",
    );
  return ratio(BigInt(value));
}

function make(
  graph: MixedGraph,
  count: number,
  terms: [number, Rational][],
  constant: Rational,
  source: number,
): MixedRow {
  const cells = graph.variables.map(() => zero);
  for (const [i, coefficient] of terms) cells[i] = add(cells[i], coefficient);
  const weights = Array.from({ length: count }, (_, i) =>
    i === source ? one : zero,
  );
  return { cells: [...cells, constant], weights };
}

function termsFor(
  row: LinearRelation,
  indices: Map<string, number>,
): [number, Rational][] {
  return row.terms.map((t) => {
    const index = indices.get(t.variable);
    if (index === undefined)
      throw new Error(`Unknown mixed variable: ${t.variable}`);
    return [index, integer(t.coefficient)];
  });
}

/** Translate normalized bounds and integer equalities into weighted >= rows. */
export function mixedRows(
  graph: MixedGraph,
  equalities: LinearRelation[],
): MixedRow[] {
  const indices = new Map(graph.variables.map((id, i) => [id, i]));
  if (indices.size !== graph.variables.length)
    throw new Error("Duplicate mixed variable");
  const count = graph.edges.length + equalities.length;
  const bounds = graph.edges.map((e, i) =>
    make(
      graph,
      count,
      [
        ...(e.to ? [[e.to - 1, one] as [number, Rational]] : []),
        ...(e.from ? [[e.from - 1, negate(one)] as [number, Rational]] : []),
      ],
      integer(e.weight),
      i,
    ),
  );
  return [
    ...bounds,
    ...equalities.flatMap((row, i) => {
      const positive = make(
        graph,
        count,
        termsFor(row, indices),
        integer(row.constant),
        bounds.length + i,
      );
      return [positive, scaleRow(positive, negate(one))];
    }),
  ];
}
