import { solveLinearEqualities } from "../../dist/layout/relations/linear.js";
import {
  add,
  multiply,
  negate,
  ratio,
  zero,
} from "../../dist/layout/relations/rational.js";

const pack = (r) => [String(r.numerator), String(r.denominator)];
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

function proofFrom(graph, rows, sources, witness) {
  const sum = witness.reduce(
    (s, w, i) => add(s, multiply(w, ratio(BigInt(rows[i].constant)))),
    zero,
  );
  const sign = sum.numerator < 0n ? negate : (r) => r;
  const proof = { edges: [], probes: [] };
  for (const [i, raw] of witness.entries()) {
    let weight = sign(raw);
    if (weight.numerator === 0n) continue;
    const source = sources[i];
    if (source.probe !== undefined) {
      proof.probes.push({ row: source.probe, weight: pack(weight) });
      continue;
    }
    let index = source.edge;
    if (weight.numerator < 0n) {
      if (!source.equal) return null;
      const e = graph.edges[index];
      index = graph.edges.findIndex(
        (r) => r.from === e.to && r.to === e.from && r.weight === -e.weight,
      );
      if (index < 0) return null;
      weight = negate(weight);
    }
    proof.edges.push({ row: index, weight: pack(weight) });
  }
  return proof;
}

// Diagnostic sufficient test only: equality contradictions and fixed-gap conflicts.
// No substitution of derived fixed values: every proof ends at input rows.
export function certificate(system, graph, probes) {
  const sources = graph.edges.flatMap((e, edge) =>
    !e.source.reverse &&
    (e.source.kind === "anchor" ||
      system.relations.find((r) => r.id === e.source.id)?.kind === "equal")
      ? [{ edge, equal: true }]
      : [],
  );
  const rows = sources.map((s) => edgeRow(graph, graph.edges[s.edge]));
  sources.push(...probes.map((_, probe) => ({ probe })));
  rows.push(...probes);
  const attempt = (equations, origins) => {
    const result = solveLinearEqualities(graph.variables, equations);
    return result.status === "contradictory"
      ? proofFrom(graph, equations, origins, result.witness)
      : null;
  };
  const equal = attempt(rows, sources);
  if (equal) return equal;
  for (const [edge, e] of graph.edges.entries()) {
    const proof = attempt([...rows, edgeRow(graph, e)], [...sources, { edge }]);
    if (proof) return proof;
  }
  return null;
}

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
