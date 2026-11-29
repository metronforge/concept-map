/* SPDX-License-Identifier: Apache-2.0
 * Research-only exact certificate checker; independently recomputes identities.
 */
import { add, multiply, zero } from "../../src/layout/relations/rational.js";
import type { Rational } from "../../src/layout/relations/rational.js";
import type { Equation, RowCertificate } from "./stream.js";

function valid(v: Rational): boolean {
  return v.denominator > 0n;
}
function product(a: Rational[], b: Rational[]): Rational {
  return a.reduce((sum, v, i) => add(sum, multiply(v, b[i])), zero);
}
/** Source prefix must end with the row being classified; no solver state read. */
export function checkRow(rows: Equation[], claim: RowCertificate): boolean {
  if (claim.status === "closed" || rows.length === 0) return false;
  const n = rows[0].a.length;
  if (!rows.every((r) => r.a.length === n && r.a.every(valid) && valid(r.b)))
    return false;
  if (claim.status === "new-direction") {
    const d = claim.direction;
    return (
      d.length === n &&
      d.every(valid) &&
      rows.slice(0, -1).every((r) => product(r.a, d).numerator === 0n) &&
      product(rows.at(-1)!.a, d).numerator !== 0n
    );
  }
  const w = claim.weights;
  if (w.length !== rows.length || !w.every(valid) || w.at(-1)!.numerator === 0n)
    return false;
  for (let j = 0; j < n; j++) {
    if (
      product(
        rows.map((r) => r.a[j]),
        w,
      ).numerator !== 0n
    )
      return false;
  }
  const right = product(
    rows.map((r) => r.b),
    w,
  ).numerator;
  return claim.status === "redundant" ? right === 0n : right !== 0n;
}
