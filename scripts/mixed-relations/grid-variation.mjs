import { checkGridWitness } from "./grid.mjs";
import { checkVariationWitness } from "./check-variation.mjs";

// Independent substitution, integrality and distinctness, without search calls.
export function checkGridVariationWitness(graph, rows, proof) {
  return (
    Array.isArray(proof) &&
    proof.length === 2 &&
    proof.every((point) => checkGridWitness(graph, rows, point)) &&
    checkVariationWitness(graph, rows, proof)
  );
}
