import { projectMixedContradiction } from "../../dist/layout/relations/mixed-contradiction.js";
import { checkMixedContradiction } from "../../dist/layout/relations/check-mixed-contradiction.js";

// Preserve the diagnostic JSON contract while exercising the typed core.
// The cap counts all input and projected rows, before parallel compaction.
// Null means no checked proof, including exhausted budget, never feasibility.
export function projectionCertificate(graph, probes, maxRows = 10_000) {
  const result = projectMixedContradiction(graph, probes, maxRows);
  if (!result || !checkMixedContradiction(graph, probes, result)) return null;
  const pack = (weights) =>
    weights.flatMap((w, row) =>
      w.numerator === 0n
        ? []
        : [{ row, weight: [String(w.numerator), String(w.denominator)] }],
    );
  return { edges: pack(result.bounds), probes: pack(result.equalities) };
}
