import {
  add,
  multiply,
  negate,
  ratio,
  zero,
} from "../../dist/layout/relations/rational.js";

function unpack(pair) {
  if (
    !Array.isArray(pair) ||
    pair.length !== 2 ||
    !pair.every((v) => typeof v === "string" && /^-?\d+$/.test(v)) ||
    BigInt(pair[1]) <= 0n
  )
    throw new Error("Invalid rational");
  return ratio(BigInt(pair[0]), BigInt(pair[1]));
}

// Independent exact substitution into INPUT rows. No equality solver, compact
// placement, nullspace or producer metadata is needed to accept a witness.
export function checkFeasibleWitness(graph, rows, proof) {
  try {
    if (!Array.isArray(proof) || proof.length !== graph.variables.length)
      return false;
    const values = proof.map(unpack);
    const vertices = [zero, ...values];
    for (const edge of graph.edges) {
      const gap = add(vertices[edge.to], negate(vertices[edge.from]));
      if (gap.numerator < BigInt(edge.weight) * gap.denominator) return false;
    }
    const index = new Map(graph.variables.map((v, i) => [v, i]));
    return rows.every((row) => {
      const left = row.terms.reduce(
        (sum, term) =>
          add(
            sum,
            multiply(
              ratio(BigInt(term.coefficient)),
              values[index.get(term.variable)],
            ),
          ),
        zero,
      );
      return left.numerator === BigInt(row.constant) * left.denominator;
    });
  } catch {
    return false;
  }
}
