import { solveLinearEqualities } from "../../dist/layout/relations/linear.js";
import { projectWitness } from "./project-witness.mjs";
import { checkFeasibleWitness } from "./check-feasible.mjs";

const pack = (values) =>
  values.map((r) => [String(r.numerator), String(r.denominator)]);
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

// Exact bounded projection in the source equality nullspace. Null carries no
// infeasibility or uniqueness claim; every returned point is checked separately.
export function feasibleWitness(system, graph, probes) {
  const rows = [...sourceEqualities(system, graph), ...probes];
  const result = solveLinearEqualities(graph.variables, rows);
  if (result.status === "contradictory") return null;
  const basis = result.status === "underdetermined" ? result.basis : [];
  const particular = result.values ?? result.particular;
  const proof = pack(particular);
  if (checkFeasibleWitness(graph, probes, proof)) return proof;
  const projected = projectWitness(graph, particular, basis);
  return projected && checkFeasibleWitness(graph, probes, projected)
    ? projected
    : null;
}
