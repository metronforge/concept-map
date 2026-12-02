import { projectAffineFeasible } from "../../dist/layout/relations/mixed-feasible.js";

// Preserve the offline affine/JSON contract while exercising the bounded core.
// Null means no point, including exhausted budget; it carries no status.
// Caller checks all input bounds and equalities independently.
export function projectWitness(graph, point, basis, maxRows = 10_000) {
  const result = projectAffineFeasible(graph, point, basis, maxRows);
  return (
    result?.map((v) => [String(v.numerator), String(v.denominator)]) ?? null
  );
}
