import { normalizeRelations } from "../../dist/layout/relations/normalize.js";
import { feasibleWitness } from "./feasible.mjs";
import { certificate } from "./certificate.mjs";
import { projectionCertificate } from "./project-certificate.mjs";
import { variationWitness } from "./variation.mjs";
import { fixedWitness } from "./fixed.mjs";
import { checkMixedResult } from "./check-classify.mjs";

// Offline rational classification: projection may grow exponentially. Null
// means no checked result; failed searches never imply a mathematical status.
export function classifyMixed(system, rows) {
  const graph = normalizeRelations(system);
  const point = feasibleWitness(system, graph, rows);
  let result;
  if (!point) {
    const proof =
      certificate(system, graph, rows) ?? projectionCertificate(graph, rows);
    result = { status: "contradictory", proof };
  } else {
    const second = variationWitness(system, graph, rows, point);
    result = second
      ? { status: "underdetermined", values: [point, second] }
      : {
          status: "determined",
          point,
          fixed: graph.variables.map((_, i) =>
            fixedWitness(graph, rows, point, i),
          ),
        };
  }
  return checkMixedResult(system, rows, result) ? result : null;
}
