import {
  add,
  divide,
  multiply,
  negate,
  ratio,
  zero,
} from "../../dist/layout/relations/rational.js";

const subtract = (a, b) => add(a, negate(b));
const pack = (r) => [String(r.numerator), String(r.denominator)];
const scale = (row, weight) => ({
  cells: row.cells.map((v) => multiply(v, weight)),
  weights: row.weights.map((v) => multiply(v, weight)),
});
const sum = (a, b) => ({
  cells: a.cells.map((v, i) => add(v, b.cells[i])),
  weights: a.weights.map((v, i) => add(v, b.weights[i])),
});

function compact(rows) {
  const unique = new Map();
  for (const row of rows) {
    const pivot = row.cells.slice(0, -1).find((v) => v.numerator !== 0n);
    if (!pivot) {
      if (row.cells.at(-1).numerator > 0n) return { conflict: row };
      continue;
    }
    const normalized = scale(
      row,
      divide(ratio(1n), pivot.numerator > 0n ? pivot : negate(pivot)),
    );
    const key = normalized.cells.slice(0, -1).map(pack).join(";");
    const prior = unique.get(key);
    if (
      !prior ||
      subtract(normalized.cells.at(-1), prior.cells.at(-1)).numerator > 0n
    )
      unique.set(key, normalized);
  }
  return { rows: [...unique.values()] };
}

function leastPairs(rows, dimension) {
  let index = 0;
  let cost = Infinity;
  for (let i = 0; i < dimension; i++) {
    const lower = rows.filter((r) => r.cells[i].numerator > 0n).length;
    const upper = rows.filter((r) => r.cells[i].numerator < 0n).length;
    if (lower * upper < cost) {
      index = i;
      cost = lower * upper;
    }
  }
  return index;
}

function project(rows, index) {
  const lower = [];
  const upper = [];
  const next = [];
  for (const row of rows) {
    const coefficient = row.cells[index];
    const rest = { ...row, cells: row.cells.filter((_, i) => i !== index) };
    if (coefficient.numerator === 0n) next.push(rest);
    else {
      const positive = coefficient.numerator > 0n;
      (positive ? lower : upper).push(
        scale(
          rest,
          divide(ratio(1n), positive ? coefficient : negate(coefficient)),
        ),
      );
    }
  }
  for (const low of lower) for (const high of upper) next.push(sum(low, high));
  return next;
}

function inputRows(graph, probes) {
  const count = graph.edges.length + probes.length;
  const make = (terms, constant, source) => {
    const cells = graph.variables.map(() => zero);
    for (const [index, coefficient] of terms)
      cells[index] = add(cells[index], ratio(BigInt(coefficient)));
    const weights = Array.from({ length: count }, () => zero);
    weights[source] = ratio(1n);
    return { cells: [...cells, ratio(BigInt(constant))], weights };
  };
  const bounds = graph.edges.map((e, i) =>
    make(
      [...(e.to ? [[e.to - 1, 1]] : []), ...(e.from ? [[e.from - 1, -1]] : [])],
      e.weight,
      i,
    ),
  );
  return [
    ...bounds,
    ...probes.flatMap((row, i) => {
      const positive = make(
        row.terms.map((t) => [
          graph.variables.indexOf(t.variable),
          t.coefficient,
        ]),
        row.constant,
        bounds.length + i,
      );
      return [positive, scale(positive, ratio(-1n))];
    }),
  ];
}

// Offline exact Fourier–Motzkin. Every operation preserves original-row weights.
// Only inequalities use nonnegative weights; probe equalities allow either sign.
// Null has no uniqueness claim. Projection can grow exponentially.
export function projectionCertificate(graph, probes) {
  let pending = inputRows(graph, probes);
  for (let dimension = graph.variables.length; dimension >= 0; dimension--) {
    const { rows, conflict } = compact(pending);
    if (conflict) {
      const proof = { edges: [], probes: [] };
      for (const [i, weight] of conflict.weights.entries()) {
        if (weight.numerator === 0n) continue;
        const bound = i < graph.edges.length;
        proof[bound ? "edges" : "probes"].push({
          row: bound ? i : i - graph.edges.length,
          weight: pack(weight),
        });
      }
      return proof;
    }
    if (dimension === 0 || rows.length === 0) return null;
    pending = project(rows, leastPairs(rows, dimension));
  }
  return null;
}
