import { projectionCertificate } from "./project-certificate.mjs";
import { checkFeasibleWitness } from "./check-feasible.mjs";
import { checkFixedWitness, motionCone } from "./check-fixed.mjs";

// Offline only: projection can grow exponentially. Null is not a motion proof.
export function fixedWitness(graph, rows, point, coordinate) {
  if (
    !checkFeasibleWitness(graph, rows, point) ||
    !Number.isInteger(coordinate) ||
    coordinate < 0 ||
    coordinate >= graph.variables.length
  )
    return null;
  const proof = [];
  for (const sign of [1, -1]) {
    const cone = motionCone(graph, rows, point, coordinate, sign);
    const certificate = projectionCertificate(cone.graph, cone.rows);
    if (!certificate) return null;
    proof.push(certificate);
  }
  return checkFixedWitness(graph, rows, point, coordinate, proof)
    ? proof
    : null;
}
