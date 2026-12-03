import { checkFeasibleWitness } from "./check-feasible.mjs";

// Two distinct input-feasible points certify a nonzero finite shift. This
// checker needs neither a basis nor any information from the search.
// Supplying a coordinate requires that coordinate itself to differ.
export function checkVariationWitness(graph, rows, proof, coordinate) {
  if (
    coordinate !== undefined &&
    (!Number.isInteger(coordinate) ||
      coordinate < 0 ||
      coordinate >= graph.variables.length)
  )
    return false;
  if (!Array.isArray(proof) || proof.length !== 2) return false;
  const [first, second] = proof;
  if (
    !checkFeasibleWitness(graph, rows, first) ||
    !checkFeasibleWitness(graph, rows, second)
  )
    return false;
  return first.some(
    ([n, d], i) =>
      (coordinate === undefined || coordinate === i) &&
      BigInt(n) * BigInt(second[i][1]) !== BigInt(second[i][0]) * BigInt(d),
  );
}
