import type { LinearRelation } from "../math/linear.js";
import { mixedInput, sourceEqualityEdges } from "../math/mixed-input.js";
import type { MixedFarkasWitness } from "../math/mixed-rows.js";
import { negate, type Rational } from "../math/rational.js";
import { ORIGIN, type AxisModel } from "./stated-model.js";
import type { RowOrigin } from "./stated-rows.js";
import type { RelationGraph, RelationEdge } from "../math/types.js";

export function lowerBound(
  edge: RelationEdge,
  graph: RelationGraph,
): LinearRelation {
  const from = graph.variables[edge.from - 1];
  const to = graph.variables[edge.to - 1];
  return {
    kind: "linear",
    terms: [
      ...(from === undefined ? [] : [{ variable: from, coefficient: 1 }]),
      ...(to === undefined ? [] : [{ variable: to, coefficient: -1 }]),
    ],
    constant: -edge.weight,
  };
}

type Append = (
  row: LinearRelation,
  origin: RowOrigin | undefined,
  relation: "eq" | "le",
  weight: Rational,
  id: string | undefined,
) => boolean;

export function visitProposalPremises(
  model: AxisModel,
  proof: MixedFarkasWitness | Rational[],
  append: Append,
) {
  const { graph, rows } = mixedInput(model.system, model.rows);
  const equalities = sourceEqualityEdges(model.system, graph);
  const bounds = Array.isArray(proof) ? undefined : proof.bounds;
  const weights = Array.isArray(proof) ? proof : proof.equalities;
  if (
    (bounds && bounds.length !== graph.edges.length) ||
    weights.length !== rows.length
  )
    return false;
  for (const [k, weight] of (bounds ?? []).entries()) {
    const edge = graph.edges[k]!;
    if (weight.numerator === 0n || edge.source.id === ORIGIN) continue;
    if (
      !append(
        lowerBound(edge, graph),
        model.relationOrigins.get(edge.source.id),
        "le",
        weight,
        edge.source.id,
      )
    )
      return false;
  }
  return appendEqualities(
    model,
    equalities,
    rows,
    weights,
    Boolean(bounds),
    append,
  );
}

function appendEqualities(
  model: AxisModel,
  equalities: ReturnType<typeof sourceEqualityEdges>,
  rows: readonly LinearRelation[],
  weights: readonly Rational[],
  flip: boolean,
  append: Append,
) {
  for (const [k, weight] of weights.entries()) {
    const edge = equalities[k];
    if (weight.numerator === 0n || edge?.source.id === ORIGIN) continue;
    const origin = edge
      ? model.relationOrigins.get(edge.source.id)
      : model.rowOrigins[k - equalities.length];
    // The mixed witness sums >= rows to 0 >= a positive constant. The
    // bounds were flipped above; flip signed equality weights as well.
    const oriented = flip ? negate(weight) : weight;
    const id = edge?.source.id ?? model.rowIds[k - equalities.length];
    if (!append(rows[k]!, origin, "eq", oriented, id)) return false;
  }
  return true;
}
