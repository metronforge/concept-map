import {
  add,
  multiply,
  ratio,
  zero,
} from "../../dist/layout/relations/rational.js";

const unpack = ([n, d]) => ratio(BigInt(n), BigInt(d));
const edgeRow = (graph, e) => ({
  kind: "linear",
  terms: [
    ...(e.to ? [{ variable: graph.variables[e.to - 1], coefficient: 1 }] : []),
    ...(e.from
      ? [{ variable: graph.variables[e.from - 1], coefficient: -1 }]
      : []),
  ],
  constant: e.weight,
});

// Independent Farkas check: nonnegative input inequalities plus signed input
// equalities must sum to 0 >= a strictly positive rational constant.
// Does not invoke elimination, fixed-coordinate substitution or the producer.
export function checkCertificate(graph, probes, proof) {
  try {
    if (!proof) return false;
    const cells = new Map(graph.variables.map((v) => [v, zero]));
    let constant = zero;
    const accumulate = (row, weight) => {
      for (const { variable, coefficient } of row.terms) {
        if (!cells.has(variable)) throw new Error("Unknown proof variable");
        cells.set(
          variable,
          add(
            cells.get(variable),
            multiply(weight, ratio(BigInt(coefficient))),
          ),
        );
      }
      constant = add(constant, multiply(weight, ratio(BigInt(row.constant))));
    };
    for (const { row, weight: packed } of proof.edges) {
      if (!Number.isInteger(row) || !graph.edges[row]) return false;
      const weight = unpack(packed);
      if (weight.numerator < 0n) return false;
      accumulate(edgeRow(graph, graph.edges[row]), weight);
    }
    for (const { row, weight } of proof.probes) {
      if (!Number.isInteger(row) || !probes[row]) return false;
      accumulate(probes[row], unpack(weight));
    }
    return (
      constant.numerator > 0n &&
      [...cells.values()].every((r) => r.numerator === 0n)
    );
  } catch {
    return false;
  }
}
