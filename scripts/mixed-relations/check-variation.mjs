import { checkFeasibleWitness } from "./check-feasible.mjs";

// Two distinct input-feasible points certify a nonzero finite shift. This
// checker needs neither a basis nor any information from the search.
export function checkVariationWitness(graph, rows, proof) {
  if (!Array.isArray(proof) || proof.length !== 2) return false;
  const [first, second] = proof;
  if (
    !checkFeasibleWitness(graph, rows, first) ||
    !checkFeasibleWitness(graph, rows, second)
  )
    return false;
  return first.some(
    ([n, d], i) =>
      BigInt(n) * BigInt(second[i][1]) !== BigInt(second[i][0]) * BigInt(d),
  );
}
