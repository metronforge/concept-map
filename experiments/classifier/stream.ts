/* SPDX-License-Identifier: Apache-2.0
 * Copyright 2026 Viktor Mikhalkin
 * Exact TypeScript adaptation of the affine-bundle insertion calculus in
 * bsolver_core.c (1df77461faf407320dab200d025fa846b2151502).
 * Changes: unnormalised rational orthogonal rows, no tolerances or square
 * roots, exact row provenance, row certificates and full nullspace output.
 * Research only; see LICENSE and NOTICE in this directory.
 */
import {
  add,
  divide,
  multiply,
  negate,
  one,
  ratio,
  zero,
} from "../../src/layout/relations/rational.js";
import type { Rational } from "../../src/layout/relations/rational.js";

export interface Equation {
  a: Rational[];
  b: Rational;
}
export type RowCertificate =
  | { status: "new-direction"; direction: Rational[] }
  | { status: "redundant" | "contradictory"; weights: Rational[] }
  | { status: "closed" };
type Normal = { a: Rational[]; weights: Rational[] };

export function dot(a: Rational[], b: Rational[]): Rational {
  return a.reduce((sum, value, i) => add(sum, multiply(value, b[i])), zero);
}
function subtract(a: Rational[], b: Rational[], factor: Rational): Rational[] {
  return a.map((value, i) =>
    add(value, negate(multiply(factor, b[i] ?? zero))),
  );
}
function residual(a: Rational[], normals: Rational[][]): Rational[] {
  return normals.reduce(
    (g, q) => subtract(g, q, divide(dot(g, q), dot(q, q))),
    a,
  );
}
function kernel(n: number, normals: Normal[]): Rational[][] {
  const basis: Rational[][] = [];
  for (let i = 0; i < n; i++) {
    const axis = Array.from({ length: n }, (_, j) => (i === j ? one : zero));
    const g = residual(
      residual(
        axis,
        normals.map((q) => q.a),
      ),
      basis,
    );
    if (dot(g, g).numerator !== 0n) basis.push(g);
  }
  return basis;
}

/** No row is examined after the first contradiction. State is private to a stream. */
export function createStream(n: number) {
  if (!Number.isSafeInteger(n) || n < 0)
    throw new RangeError("Invalid dimension");
  const normals: Normal[] = [];
  let x = Array.from({ length: n }, () => zero);
  let seen = 0;
  let conflict: Rational[] | undefined;

  function insert(row: Equation): RowCertificate {
    if (conflict) return { status: "closed" };
    if (row.a.length !== n) throw new RangeError("Wrong row dimension");
    let g = row.a;
    let weights = Array.from({ length: seen + 1 }, (_, i) =>
      i === seen ? one : zero,
    );
    for (const q of normals) {
      const factor = divide(dot(g, q.a), dot(q.a, q.a));
      g = subtract(g, q.a, factor);
      weights = subtract(weights, q.weights, factor);
    }
    const rho = add(row.b, negate(dot(row.a, x)));
    seen++;
    const norm = dot(g, g);
    if (norm.numerator === 0n) {
      if (rho.numerator !== 0n) conflict = weights;
      return { status: conflict ? "contradictory" : "redundant", weights };
    }
    const factor = divide(rho, norm);
    x = x.map((value, i) => add(value, multiply(factor, g[i])));
    normals.push({ a: g, weights });
    return { status: "new-direction", direction: [...g] };
  }
  function result() {
    if (conflict)
      return { status: "contradictory" as const, witness: [...conflict] };
    if (normals.length === n)
      return { status: "determined" as const, values: [...x] };
    return {
      status: "underdetermined" as const,
      particular: [...x],
      basis: kernel(n, normals),
    };
  }
  return { insert, result };
}

/** Convert integer ticks without passing unsafe JS numbers through BigInt. */
export function integer(value: number | bigint): Rational {
  if (typeof value === "number" && !Number.isSafeInteger(value))
    throw new RangeError("Unsafe integer");
  return ratio(BigInt(value));
}
