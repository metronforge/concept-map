import { normalizeRelations } from "../../dist/layout/relations/normalize.js";
import { checkCertificate } from "./certificate.mjs";
import { checkFeasibleWitness } from "./check-feasible.mjs";
import { checkVariationWitness } from "./check-variation.mjs";
import { checkFixedWitness } from "./check-fixed.mjs";

// Check every conclusion against input rows, without any producer/search call.
export function checkMixedResult(system, rows, result) {
  try {
    const graph = normalizeRelations(system);
    switch (result?.status) {
      case "contradictory":
        return checkCertificate(graph, rows, result.proof);
      case "underdetermined":
        return checkVariationWitness(graph, rows, result.values);
      case "determined":
        return (
          checkFeasibleWitness(graph, rows, result.point) &&
          Array.isArray(result.fixed) &&
          result.fixed.length === graph.variables.length &&
          graph.variables.every((_, i) =>
            checkFixedWitness(graph, rows, result.point, i, result.fixed[i]),
          )
        );
      default:
        return false;
    }
  } catch {
    return false;
  }
}
