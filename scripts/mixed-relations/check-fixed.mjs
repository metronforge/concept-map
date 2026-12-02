import {
  add,
  negate,
  ratio,
  zero,
} from "../../dist/layout/relations/rational.js";
import { checkFeasibleWitness } from "./check-feasible.mjs";
import { checkCertificate } from "./certificate.mjs";

// Reconstruct from input and a checked point, never producer tight-row metadata.
// Every difference of feasible points obeys these homogeneous tight bounds.
export function motionCone(graph, rows, point, coordinate, sign) {
  const values = [zero, ...point.map(([n, d]) => ratio(BigInt(n), BigInt(d)))];
  const edges = graph.edges
    .filter(({ from, to, weight }) => {
      const gap = add(values[to], negate(values[from]));
      return gap.numerator === BigInt(weight) * gap.denominator;
    })
    .map((edge) => ({ ...edge, weight: 0 }));
  edges.push({
    from: sign === 1 ? 0 : coordinate + 1,
    to: sign === 1 ? coordinate + 1 : 0,
    weight: 1,
  });
  return {
    graph: { ...graph, edges },
    rows: rows.map((row) => ({ ...row, constant: 0 })),
  };
}

// Both signs must be impossible. A nonzero coordinate motion can always be
// positively rescaled to magnitude >= 1 in this homogeneous cone.
export function checkFixedWitness(graph, rows, point, coordinate, proof) {
  try {
    if (
      !Number.isInteger(coordinate) ||
      coordinate < 0 ||
      coordinate >= graph.variables.length ||
      !Array.isArray(proof) ||
      proof.length !== 2 ||
      !checkFeasibleWitness(graph, rows, point)
    )
      return false;
    return [1, -1].every((sign, i) => {
      const cone = motionCone(graph, rows, point, coordinate, sign);
      return checkCertificate(cone.graph, cone.rows, proof[i]);
    });
  } catch {
    return false;
  }
}
