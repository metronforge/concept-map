import {
  add,
  divide,
  multiply,
  negate,
  ratio,
  zero,
} from "../../dist/layout/relations/rational.js";

const subtract = (a, b) => add(a, negate(b));
const compare = (a, b) => subtract(a, b).numerator;

// Positive rescaling preserves >=. Keep only the strongest parallel row.
function compact(rows) {
  const unique = new Map();
  for (const row of rows) {
    const pivot = row.slice(0, -1).find((v) => v.numerator !== 0n);
    if (!pivot) {
      if (row.at(-1).numerator > 0n) return null;
      continue;
    }
    const scale = pivot.numerator > 0n ? pivot : negate(pivot);
    const normalized = row.map((v) => divide(v, scale));
    const key = normalized
      .slice(0, -1)
      .map((v) => `${v.numerator}/${v.denominator}`)
      .join(",");
    const prior = unique.get(key);
    if (!prior || compare(normalized.at(-1), prior.at(-1)) > 0n)
      unique.set(key, normalized);
  }
  return [...unique.values()];
}

function leastPairs(rows, dimension) {
  let selected = 0;
  let cost = Infinity;
  for (let i = 0; i < dimension; i++) {
    const positive = rows.filter((r) => r[i].numerator > 0n).length;
    const negative = rows.filter((r) => r[i].numerator < 0n).length;
    if (positive * negative < cost) {
      selected = i;
      cost = positive * negative;
    }
  }
  return selected;
}

function project(rows, index) {
  const lower = [];
  const upper = [];
  const projected = [];
  for (const row of rows) {
    const coefficient = row[index];
    const rest = row.filter((_, i) => i !== index);
    if (coefficient.numerator === 0n) projected.push(rest);
    else {
      const target = coefficient.numerator > 0n ? lower : upper;
      target.push(rest.map((v) => divide(v, coefficient)));
    }
  }
  for (const low of lower)
    for (const high of upper)
      projected.push(low.map((v, i) => subtract(v, high[i])));
  return projected;
}

function restore(rows, index, values) {
  let lower = null;
  let upper = null;
  for (const row of rows) {
    if (row[index].numerator === 0n) continue;
    const coefficients = row.slice(0, -1).filter((_, i) => i !== index);
    const used = coefficients.reduce(
      (sum, v, i) => add(sum, multiply(v, values[i])),
      zero,
    );
    const bound = divide(subtract(row.at(-1), used), row[index]);
    if (row[index].numerator > 0n) {
      if (lower === null || compare(bound, lower) > 0n) lower = bound;
    } else if (upper === null || compare(bound, upper) < 0n) upper = bound;
  }
  if (lower !== null && upper !== null && compare(lower, upper) > 0n)
    return null;
  const value =
    lower !== null && compare(lower, zero) > 0n
      ? lower
      : upper !== null && compare(upper, zero) < 0n
        ? upper
        : zero;
  return [...values.slice(0, index), value, ...values.slice(index)];
}

function parameters(input, dimension) {
  const rows = compact(input);
  if (rows === null) return null;
  if (dimension === 0) return [];
  const index = leastPairs(rows, dimension);
  const rest = parameters(project(rows, index), dimension - 1);
  return rest === null ? null : restore(rows, index, rest);
}

// Exact Fourier–Motzkin construction in the FULL supplied parameter space.
// Caller checks equality preservation and all input bounds independently.
// Null carries no source-row contradiction certificate and stays undecided.
export function projectWitness(graph, point, basis) {
  const values = [zero, ...point];
  const directions = basis.map((d) => [zero, ...d]);
  const rows = graph.edges.map(({ from, to, weight }) => [
    ...directions.map((d) => subtract(d[to], d[from])),
    subtract(ratio(BigInt(weight)), subtract(values[to], values[from])),
  ]);
  const result = parameters(rows, basis.length);
  if (result === null) return null;
  return point.map((value, i) => {
    const r = result.reduce(
      (sum, parameter, j) => add(sum, multiply(parameter, basis[j][i])),
      value,
    );
    return [String(r.numerator), String(r.denominator)];
  });
}
