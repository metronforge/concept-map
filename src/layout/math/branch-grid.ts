/**
 * Branch and bound over whole ticks, the textbook method for an integer
 * program: solve the rational relaxation, split on a fractional coordinate
 * (x ≤ floor or x ≥ ceil) and keep the best whole point, pruning branches
 * whose rational optimum is no better. Used only after rounding and the
 * lattice neighbourhood found no grid point, so drawings that place today do
 * not change. Every node solves the same placement state exactly.
 *
 * The search runs in the coordinates z of the integer lattice of the
 * equality rows, x = p + U z: every whole z gives whole ticks that satisfy
 * the equalities, so only z is branched on, and the remaining rows are
 * difference bounds.
 */
import { add, multiply, ratio, type Rational } from "./rational.js";
import {
  createPlacementState,
  insertGroup,
  type PlacementRow,
  type PlacementState,
  type Target,
} from "./placement-state.js";
import { solve } from "./placement-solve.js";
import type { IntegerLattice } from "./integer-lattice.js";

/** Rational relaxations solved per call at most. */
const NODES = 64;

const floorOf = ({ numerator, denominator }: Rational) =>
  numerator >= 0n
    ? numerator / denominator
    : -((-numerator + denominator - 1n) / denominator);

const distance = (value: Rational, target: bigint): Rational => {
  const d = add(value, ratio(-target));
  return d.numerator < 0n ? ratio(-d.numerator, d.denominator) : d;
};

/** Σ weight·|x − target|, compared exactly. */
function cost(
  state: PlacementState,
  point: readonly Rational[],
  targets: readonly Target[],
): Rational {
  return targets.reduce((sum, { coordinate, target, weight }) => {
    const value = point[state.coordinates.indexOf(coordinate)]!;
    return add(sum, multiply(ratio(weight), distance(value, target)));
  }, ratio(0n));
}

const less = (a: Rational, b: Rational) =>
  a.numerator * b.denominator < b.numerator * a.denominator;

interface Search {
  readonly targets: readonly Target[];
  /** Index of the first lattice coordinate z; x comes before it. */
  readonly free: number;
  nodes: number;
  best?: { point: Rational[]; cost: Rational };
}

const bound = (name: string, sign: bigint, value: bigint): PlacementRow => ({
  id: `branch:${name}:${sign}:${value}`,
  relation: "ge",
  terms: [[name, sign]],
  bound: sign * value,
});

function branch(search: Search, state: PlacementState): void {
  if (search.nodes-- <= 0) return;
  const solution = solve(state, search.targets);
  if (solution.kind !== "point") return;
  const value = cost(state, solution.point, search.targets);
  if (search.best && !less(value, search.best.cost)) return;
  const k = solution.point.findIndex(
    (v, i) => i >= search.free && v.denominator !== 1n,
  );
  if (k < 0) {
    search.best = { point: [...solution.point], cost: value };
    return;
  }
  const name = state.coordinates[k]!;
  const { numerator, denominator } = solution.point[k]!;
  const low = floorOf(solution.point[k]!);
  // Explore the nearer side first, so the first whole point is a good bound.
  const nearer = 2n * (numerator - low * denominator) <= denominator;
  const sides = [bound(name, -1n, low), bound(name, 1n, low + 1n)];
  for (const row of nearer ? sides : sides.reverse()) {
    const next = insertGroup(state, {
      id: row.id,
      strength: "required",
      rows: [row],
    });
    if (next.kind === "accepted") branch(search, next.state);
  }
}

/** The whole-tick point nearest the targets, or undefined when the search
 * ran out of nodes or the rows have no whole-tick point. `rows` are the
 * placement rows over `coordinates`; `held` rows keep coordinates the caller
 * must not move. */
export function branchGrid(
  coordinates: readonly string[],
  rows: readonly PlacementRow[],
  lattice: IntegerLattice,
  targets: readonly Target[],
  held: readonly PlacementRow[],
): Rational[] | undefined {
  const z = lattice.basis.map((_, j) => `@z${j}`);
  // x_i − Σ_j U_ij z_j = p_i ties every coordinate to the lattice.
  const links = coordinates.map<PlacementRow>((name, i) => ({
    id: `lattice:${name}`,
    relation: "eq",
    terms: [
      [name, 1n],
      ...lattice.basis.flatMap((column, j) =>
        column[i] ? [[z[j]!, -column[i]!] as const] : [],
      ),
    ],
    bound: lattice.point[i]!,
  }));
  const start = insertGroup(createPlacementState([...coordinates, ...z]), {
    id: "grid",
    strength: "required",
    rows: [...rows, ...links, ...held],
  });
  if (start.kind !== "accepted") return undefined;
  const search: Search = { targets, free: coordinates.length, nodes: NODES };
  branch(search, start.state);
  return search.best?.point.slice(0, coordinates.length);
}
