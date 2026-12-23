/**
 * A grid point for rows that may miss their constant by a stated slack.
 *
 * Nested fractions leave few points on the 1/64 grid that satisfy every row
 * exactly, and the nearest one can lie thousands of units away from the
 * rational optimum. The drawing check accepts half a tick on such rows, so
 * when the exact point is far, each row with slack becomes two bounds and the
 * placement state is solved and rounded as usual. All other rows stay exact.
 */
import type { Rational } from "./rational.js";
import {
  createPlacementState,
  insertGroup,
  type PlacementRow,
  type PlacementState,
  type Target,
} from "./placement-state.js";
import { quantize, satisfies } from "./placement-grid.js";
import { solve } from "./placement-solve.js";
import { fixOne, type Step } from "./state-round.js";

/** 32 units, the default gap between neighbouring boxes, in ticks. */
const FAR = 32n * 64n;

/** Whether the grid moved some coordinate by more than a default gap. */
export function isFar(
  grid: readonly Rational[],
  optimum: readonly Rational[],
): boolean {
  return grid.some(({ numerator, denominator }, i) => {
    const best = optimum[i]!;
    const shift = numerator * best.denominator - best.numerator * denominator;
    const limit = FAR * denominator * best.denominator;
    return shift > limit || -shift > limit;
  });
}

const within = (row: PlacementRow, slack: bigint): PlacementRow[] => [
  { ...row, id: `${row.id}:low`, relation: "ge", bound: row.bound - slack },
  {
    id: `${row.id}:high`,
    relation: "ge",
    terms: row.terms.map(([name, weight]) => [name, -weight] as const),
    bound: -row.bound - slack,
  },
];

/** One unit: room for the rounding errors of nested rows, which add up. */
const ROOM = 64n;

const signature = (row: PlacementRow, sign: bigint) =>
  [
    ...row.terms.map(([name, weight]) => `${sign * weight}*${name}`).sort(),
    sign * row.bound,
  ].join(" ");

/** Bounds with some room to spare. The two halves of an equality keep theirs. */
function roomy(rows: readonly PlacementRow[]): PlacementRow[] {
  const known = new Set(rows.map((row) => signature(row, 1n)));
  return rows.map((row) =>
    row.relation === "eq" || known.has(signature(row, -1n))
      ? row
      : { ...row, bound: row.bound + ROOM },
  );
}

function stateOf(
  coordinates: readonly string[],
  rows: readonly PlacementRow[],
): PlacementState | undefined {
  const step = insertGroup(createPlacementState(coordinates), {
    id: "slack",
    strength: "required",
    rows,
  });
  return step.kind === "accepted" ? step.state : undefined;
}

/** Coordinates in the order to round them: a row with slack places its first
 * coordinate, so that one comes after the coordinates it is placed by. */
function roundingOrder(
  coordinates: readonly string[],
  placing: readonly PlacementRow[],
): string[] {
  const order = new Set<string>();
  const open = new Set<string>();
  const visit = (name: string) => {
    if (order.has(name) || open.has(name)) return;
    open.add(name);
    for (const { terms } of placing)
      if (terms[0]?.[0] === name) terms.slice(1).forEach(([by]) => visit(by));
    order.add(name);
  };
  coordinates.forEach(visit);
  return [...order];
}

/** Whole ticks near the targets that keep every row within its slack, or
 * undefined when rounding finds none. `sources` state the slack of the first rows.
 * Bounds that hold with no room leave nothing for rounding, so the point to
 * round comes from slightly wider bounds; the result satisfies the given ones. */
export function placeWithSlack(
  coordinates: readonly string[],
  rows: readonly PlacementRow[],
  sources: readonly { slack?: number }[],
  targets: readonly Target[],
): Rational[] | undefined {
  const exact = rows.filter((_, i) => sources[i]?.slack === undefined);
  const placing = rows.filter((row) => !exact.includes(row));
  const near = rows.flatMap((row, i) => {
    const slack = sources[i]?.slack;
    return slack === undefined ? [] : within(row, BigInt(slack));
  });
  const wide = stateOf(coordinates, [...roomy(exact), ...near]);
  const state = stateOf(coordinates, [...exact, ...near]);
  const start = wide && solve(wide, targets);
  if (!state || start?.kind !== "point") return undefined;
  const ticks = quantize(start.point);
  const goals = targets.map((target) => ({
    ...target,
    target: ticks[coordinates.indexOf(target.coordinate)]!,
  }));
  let step: Step | null = { state, point: start.point };
  for (const name of roundingOrder(coordinates, placing)) {
    step = fixOne(step, coordinates.indexOf(name), goals);
    if (!step) return undefined;
  }
  return satisfies(state, quantize(step.point)) ? [...step.point] : undefined;
}
