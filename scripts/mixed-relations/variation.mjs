import { projectMixedVariation } from "../../dist/layout/relations/mixed-variation.js";
import { ratio } from "../../dist/layout/relations/rational.js";
import { sourceEqualities } from "./feasible.mjs";
import { checkFeasibleWitness } from "./check-feasible.mjs";
import { checkVariationWitness } from "./check-variation.mjs";

// Preserve the offline JSON contract while exercising bounded typed motion.
// Null means no witness, including exhaustion; it never proves uniqueness.
export function variationWitness(
  system,
  graph,
  rows,
  first,
  coordinate,
  maxRows = 10_000,
) {
  if (!checkFeasibleWitness(graph, rows, first)) return null;
  const second = projectMixedVariation(
    graph,
    [...sourceEqualities(system, graph), ...rows],
    first.map(([n, d]) => ratio(BigInt(n), BigInt(d))),
    maxRows,
    coordinate,
  );
  const packed = second?.map((v) => [
    String(v.numerator),
    String(v.denominator),
  ]);
  return packed &&
    checkVariationWitness(graph, rows, [first, packed], coordinate)
    ? packed
    : null;
}
