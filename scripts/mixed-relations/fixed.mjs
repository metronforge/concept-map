import { projectMixedFixed } from "../../dist/layout/relations/mixed-fixed.js";
import { checkMixedFixed } from "../../dist/layout/relations/check-mixed-fixed.js";
import { ratio } from "../../dist/layout/relations/rational.js";
import { checkFeasibleWitness } from "./check-feasible.mjs";
import { checkFixedWitness } from "./check-fixed.mjs";

// Preserve the diagnostic JSON contract; each signed search has its own cap.
// Null means no checked proof, including budget exhaustion, never motion.
export function fixedWitness(graph, rows, point, coordinate, maxRows = 10_000) {
  if (!checkFeasibleWitness(graph, rows, point)) return null;
  const values = point.map(([n, d]) => ratio(BigInt(n), BigInt(d)));
  const proof = projectMixedFixed(graph, rows, values, coordinate, maxRows);
  if (!proof || !checkMixedFixed(graph, rows, values, coordinate, proof))
    return null;
  const pack = (weights) =>
    weights.flatMap((w, row) =>
      w.numerator === 0n
        ? []
        : [{ row, weight: [String(w.numerator), String(w.denominator)] }],
    );
  const packed = proof.map((p) => ({
    edges: pack(p.bounds),
    probes: pack(p.equalities),
  }));
  return checkFixedWitness(graph, rows, point, coordinate, packed)
    ? packed
    : null;
}
