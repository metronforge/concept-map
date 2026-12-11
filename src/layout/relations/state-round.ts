/** Rounding a rational point of the placement state to whole ticks. */
import type { Rational } from "../math/rational.js";
import {
  insertGroup,
  type PlacementRow,
  type PlacementState,
  type Target,
} from "../math/placement-state.js";
import { solve } from "../math/placement-solve.js";
import { quantize, satisfies } from "../math/placement-grid.js";

const floorOf = ({ numerator, denominator }: Rational) =>
  numerator >= 0n
    ? numerator / denominator
    : -((-numerator + denominator - 1n) / denominator);

type Step = { state: PlacementState; point: readonly Rational[] };

const fix = (id: string, name: string, value: bigint): PlacementRow => ({
  id,
  relation: "eq",
  terms: [[name, 1n]],
  bound: value,
});

/** Steady coordinates the rational point left at their targets. */
function keptRows(
  state: PlacementState,
  point: readonly Rational[],
  targets: readonly Target[],
  steady: ReadonlySet<string>,
): PlacementRow[] {
  return targets.flatMap(({ coordinate, target }) => {
    const value = point[state.coordinates.indexOf(coordinate)]!;
    return steady.has(coordinate) &&
      value.denominator === 1n &&
      value.numerator === target
      ? [fix(`kept:${coordinate}`, coordinate, target)]
      : [];
  });
}

/** Fix one fractional coordinate to the neighbouring tick nearer its target
 * (the other one if that has no point) and solve again. */
function fixOne(step: Step, c: number, targets: readonly Target[]) {
  const name = step.state.coordinates[c]!;
  const low = floorOf(step.point[c]!);
  const goal = targets.find(({ coordinate }) => coordinate === name)?.target;
  const order =
    goal !== undefined && goal > low ? [low + 1n, low] : [low, low + 1n];
  for (const value of order) {
    const inserted = insertGroup(step.state, {
      id: `round:${name}`,
      strength: "preferred",
      rows: [fix(`round:${name}`, name, value)],
    });
    if (inserted.kind !== "accepted") continue;
    const solution = solve(inserted.state, targets);
    if (solution.kind === "point")
      return { state: inserted.state, point: solution.point };
  }
  return null;
}

/** Fix one fractional coordinate at a time and solve again, so the objective
 * still decides which boxes move. Rounding never moves a steady box the
 * rational point left in place. */
export function round(
  state: PlacementState,
  point: readonly Rational[],
  targets: readonly Target[],
  steady: ReadonlySet<string>,
): bigint[] | null {
  const kept = insertGroup(state, {
    id: "round:kept",
    strength: "preferred",
    rows: keptRows(state, point, targets, steady),
  });
  if (kept.kind !== "accepted") return null;
  let step: Step | null = { state: kept.state, point };
  for (const _ of state.coordinates) {
    const ticks = quantize(step.point);
    if (satisfies(step.state, ticks)) return ticks;
    const c = step.point.findIndex(({ denominator }) => denominator !== 1n);
    if (c < 0) return null;
    step = fixOne(step, c, targets);
    if (!step) return null;
  }
  return null;
}
