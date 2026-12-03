import { checkFeasibleWitness } from "./check-feasible.mjs";
import { checkVariationWitness } from "./check-variation.mjs";

// Independent input substitution plus integrality; no search metadata is used.
export function checkGridWitness(graph, rows, point) {
  try {
    return (
      checkFeasibleWitness(graph, rows, point) &&
      point.every(([n, d]) => BigInt(n) % BigInt(d) === 0n)
    );
  } catch {
    return false;
  }
}

function nearbyDomains(point) {
  return point.map(([n, d]) => {
    const numerator = BigInt(n);
    const denominator = BigInt(d);
    const quotient = numerator / denominator;
    const floor = quotient - (numerator % denominator < 0n ? 1n : 0n);
    const ceil = floor + (numerator % denominator !== 0n ? 1n : 0n);
    return [...new Set([floor, ceil, floor - 1n, ceil + 1n])];
  });
}

function inputConstraints(graph, rows) {
  const index = new Map(graph.variables.map((v, i) => [v, i + 1]));
  return [
    ...graph.edges.map((e) => ({
      terms: [
        [e.to, 1n],
        [e.from, -1n],
      ],
      constant: BigInt(e.weight),
      equality: false,
    })),
    ...rows.map((r) => ({
      terms: r.terms.map((t) => [index.get(t.variable), BigInt(t.coefficient)]),
      constant: BigInt(r.constant),
      equality: true,
    })),
  ];
}

function canComplete(constraints, values, ranges) {
  return constraints.every(({ terms, constant, equality }) => {
    let min = 0n;
    let max = 0n;
    for (const [i, coefficient] of terms) {
      const [low, high] =
        values[i] === null ? ranges[i] : [values[i], values[i]];
      min += coefficient * (coefficient >= 0n ? low : high);
      max += coefficient * (coefficient >= 0n ? high : low);
    }
    return max >= constant && (!equality || min <= constant);
  });
}

// Finite local search only: floor-1 through ceil+1 in integer ticks. Failure
// proves nothing about grid feasibility elsewhere. Cost can be exponential.
// An optional excluded grid point asks for a distinct point in that neighborhood.
export function gridWitness(graph, rows, point, excluded) {
  if (!checkFeasibleWitness(graph, rows, point)) return null;
  if (excluded !== undefined && !checkGridWitness(graph, rows, excluded))
    return null;
  const accept = (proof) =>
    checkGridWitness(graph, rows, proof) &&
    (excluded === undefined ||
      checkVariationWitness(graph, rows, [excluded, proof]));
  if (accept(point)) return point;
  const domains = nearbyDomains(point);
  const constraints = inputConstraints(graph, rows);
  const values = [0n, ...graph.variables.map(() => null)];
  const ranges = [[0n, 0n], ...domains.map((d) => [d.at(-2), d.at(-1)])];
  function search(i) {
    if (!canComplete(constraints, values, ranges)) return null;
    if (i === values.length) {
      const proof = values.slice(1).map((n) => [String(n), "1"]);
      return accept(proof) ? proof : null;
    }
    for (const value of domains[i - 1]) {
      values[i] = value;
      const proof = search(i + 1);
      if (proof) return proof;
    }
    values[i] = null;
    return null;
  }
  return search(1);
}
