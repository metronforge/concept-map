/** Rounding a point of the placement state to whole ticks and checking it. */
import type { Rational } from "./rational.js";
import type { PlacementState } from "./placement-state.js";

/** Round once to whole ticks; the caller checks the rounded point. */
export function quantize(point: readonly Rational[]): bigint[] {
  return point.map(({ numerator, denominator }) => {
    const twice = 2n * numerator + denominator;
    const floor = twice / (2n * denominator);
    return twice < 0n && twice % (2n * denominator) !== 0n ? floor - 1n : floor;
  });
}

/** Whether whole-tick coordinates satisfy every row of the state exactly. */
export function satisfies(
  state: PlacementState,
  ticks: readonly bigint[],
): boolean {
  return state.rows.every((row) => {
    let value = 0n;
    for (const [coordinate, weight] of row.terms)
      value += weight * ticks[state.coordinates.indexOf(coordinate)]!;
    return row.relation === "eq" ? value === row.bound : value >= row.bound;
  });
}
