import { solveLinearEqualities } from "../../dist/layout/relations/linear.js";
import { solveRelations } from "../../dist/layout/relations/solve.js";
import { lineWitness } from "./line-witness.mjs";
import { planeWitness } from "./plane-witness.mjs";
import { projectWitness } from "./project-witness.mjs";
import { checkFeasibleWitness } from "./check-feasible.mjs";

const pack = (values) =>
  values.map((r) => [String(r.numerator), String(r.denominator)]);
const fixed = (variable, constant) => ({
  kind: "linear",
  terms: [{ variable, coefficient: 1 }],
  constant,
});

export function sourceEqualities(system, graph) {
  const equalIds = new Set(
    system.relations.filter((r) => r.kind === "equal").map((r) => r.id),
  );
  return graph.edges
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
}

// Sufficient feasibility test, not a mixed solver. Keep source equalities and
// probes, then try retaining compact coordinates in source variable order.
// Consistency with equalities alone may choose a bad point for inequalities;
// try lines, planes, then full exact projection in the original nullspace.
// Null has NO infeasibility certificate or uniqueness claim.
export function feasibleWitness(system, graph, probes) {
  const rows = [...sourceEqualities(system, graph), ...probes];
  let result = solveLinearEqualities(graph.variables, rows);
  if (result.status === "contradictory") return null;
  const basis = result.status === "underdetermined" ? result.basis : [];
  const particular = result.values ?? result.particular;
  const compact = solveRelations(system);
  if (compact.status === "contradictory") return null;
  for (const { variable, position } of compact.placements) {
    const row = fixed(variable, position * 64);
    const next = solveLinearEqualities(graph.variables, [...rows, row]);
    if (next.status === "contradictory") continue;
    rows.push(row);
    result = next;
  }
  const point = result.values ?? result.particular;
  const proof = pack(point);
  if (checkFeasibleWitness(graph, probes, proof)) return proof;
  for (const start of [point, particular]) {
    for (const direction of basis) {
      const shifted = lineWitness(graph, start, direction);
      if (shifted && checkFeasibleWitness(graph, probes, shifted))
        return shifted;
    }
  }
  for (const start of [point, particular]) {
    for (let i = 0; i < basis.length; i++) {
      for (let j = i + 1; j < basis.length; j++) {
        const shifted = planeWitness(graph, start, basis[i], basis[j]);
        if (shifted && checkFeasibleWitness(graph, probes, shifted))
          return shifted;
      }
    }
  }
  const projected = projectWitness(graph, particular, basis);
  return projected && checkFeasibleWitness(graph, probes, projected)
    ? projected
    : null;
}
