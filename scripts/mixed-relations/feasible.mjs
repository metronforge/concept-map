import { solveLinearEqualities } from "../../dist/layout/relations/linear.js";
import { solveRelations } from "../../dist/layout/relations/solve.js";
import { checkFeasibleWitness } from "./check-feasible.mjs";

const pack = (values) =>
  values.map((r) => [String(r.numerator), String(r.denominator)]);
const fixed = (variable, constant) => ({
  kind: "linear",
  terms: [{ variable, coefficient: 1 }],
  constant,
});

// Sufficient feasibility test, not a mixed solver. Keep source equalities and
// probes, then try retaining compact coordinates in source variable order.
// Consistency with equalities alone may choose a bad point for inequalities;
// in that case return null, with NO infeasibility or uniqueness claim.
export function feasibleWitness(system, graph, probes) {
  const equalIds = new Set(
    system.relations.filter((r) => r.kind === "equal").map((r) => r.id),
  );
  const rows = graph.edges
    .filter(
      (e) =>
        !e.source.reverse &&
        (e.source.kind === "anchor" || equalIds.has(e.source.id)),
    )
    .map((e) => ({
      kind: "linear",
      terms: [
        ...(e.to
          ? [{ variable: graph.variables[e.to - 1], coefficient: 1 }]
          : []),
        ...(e.from
          ? [{ variable: graph.variables[e.from - 1], coefficient: -1 }]
          : []),
      ],
      constant: e.weight,
    }));
  rows.push(...probes);
  let result = solveLinearEqualities(graph.variables, rows);
  if (result.status === "contradictory") return null;
  const compact = solveRelations(system);
  if (compact.status === "contradictory") return null;
  for (const { variable, position } of compact.placements) {
    const row = fixed(variable, position * 64);
    const next = solveLinearEqualities(graph.variables, [...rows, row]);
    if (next.status === "contradictory") continue;
    rows.push(row);
    result = next;
  }
  const proof = pack(result.values ?? result.particular);
  return checkFeasibleWitness(graph, probes, proof) ? proof : null;
}
