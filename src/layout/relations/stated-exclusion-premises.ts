import type { LinearRelation } from "./linear.js";
import { mixedInput, sourceEqualityEdges } from "./mixed-input.js";
import type { MixedFarkasWitness } from "./mixed-rows.js";
import type { Rational } from "./rational.js";
import { ORIGIN, type AxisModel } from "./stated-model.js";
import type { RowOrigin } from "./stated-rows.js";
import type { RelationGraph, RelationEdge } from "./types.js";

function lowerBound(edge: RelationEdge, graph: RelationGraph): LinearRelation {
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

export function visitProposalPremises(
  model: AxisModel,
  proof: MixedFarkasWitness,
  append: (
    row: LinearRelation,
    origin: RowOrigin | undefined,
    relation: "eq" | "le",
    weight: Rational,
  ) => boolean,
) {
  const { graph, rows } = mixedInput(model.system, model.rows);
  const equalities = sourceEqualityEdges(model.system, graph);
  if (
    proof.bounds.length !== graph.edges.length ||
    proof.equalities.length !== rows.length
  )
    return false;
  for (const [k, weight] of proof.bounds.entries()) {
    const edge = graph.edges[k]!;
    if (weight.numerator === 0n || edge.source.id === ORIGIN) continue;
    if (
      !append(
        lowerBound(edge, graph),
        model.relationOrigins.get(edge.source.id),
        "le",
        weight,
      )
    )
      return false;
  }
  for (const [k, weight] of proof.equalities.entries()) {
    const edge = equalities[k];
    if (weight.numerator === 0n || edge?.source.id === ORIGIN) continue;
    const origin = edge
      ? model.relationOrigins.get(edge.source.id)
      : model.rowOrigins[k - equalities.length];
    if (!append(rows[k]!, origin, "eq", weight)) return false;
  }
  return true;
}
