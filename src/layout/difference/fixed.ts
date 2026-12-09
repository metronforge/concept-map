import type { Budget } from "../math/budget.js";
import type { Scope } from "../math/scope.js";
import { solveSingleton } from "../math/singleton.js";
import { admit, type ShadowStorage } from "../shadow/work.js";
import { admitDifferenceScope, difference, type Difference } from "./rows.js";

const q = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });

function contradiction(
  scope: Scope,
  row: Difference,
  direction: 1n | -1n,
  pins: ReadonlyMap<number, Difference>,
) {
  const terms = [
    { occurrence: row.occurrence, weight: q(direction, row.scale) },
  ];
  for (const [index, sign] of [
    [row.from, -direction],
    [row.to, direction],
  ] as const) {
    const pin = pins.get(index);
    if (pin)
      terms.push({
        occurrence: pin.occurrence,
        weight: q(pin.from ? sign : -sign, pin.scale),
      });
  }
  return {
    proposition: "empty",
    proof: { scope, rule: "linear", terms },
  } as const;
}

function differenceRows(scope: Scope, budget: Budget, owner: ShadowStorage) {
  const { space, ledger } = scope.model;
  const count = space.coordinates.length;
  // The difference normalizer and signed certificate use bounded BigInts.
  // The common determiner independently admits its pivot arithmetic.
  admit(() => budget.arithmetic(54, 56n, 8 * ledger.occurrences.length));
  owner.reserve(3 * count + 6 * ledger.occurrences.length + 7);
  const rows = new Map<
    Scope["model"]["ledger"]["occurrences"][number],
    Difference
  >();
  for (const item of ledger.occurrences) {
    const row = difference(item, true);
    if (!row) return undefined;
    rows.set(item, row);
  }
  return rows;
}

function unaryPivots(
  solved: Extract<ReturnType<typeof solveSingleton>, { kind: "singleton" }>,
  rows: NonNullable<ReturnType<typeof differenceRows>>,
) {
  const pins = new Map<number, Difference>();
  for (const { axis, occurrence } of solved.pivots) {
    const row = rows.get(occurrence);
    if (!row || (row.from && row.to)) return undefined;
    pins.set(axis + 1, row);
  }
  return pins;
}

function proof(
  scope: Scope,
  solved: Extract<ReturnType<typeof solveSingleton>, { kind: "singleton" }>,
  rows: NonNullable<ReturnType<typeof differenceRows>>,
  pins: ReadonlyMap<number, Difference>,
) {
  const coordinate = (index: number) =>
    index ? solved.point[index - 1]!.numerator : 0n;
  for (const row of rows.values()) {
    const value = coordinate(row.from) - coordinate(row.to);
    if (value > row.bound) return contradiction(scope, row, 1n, pins);
    if (value < row.bound && row.occurrence.row.relation === "eq")
      return contradiction(scope, row, -1n, pins);
  }
  return {
    proposition: "nonempty",
    proof: { scope, rule: "membership", point: solved.point },
  } as const;
}

/** The singleton operation owns pivot evaluation. This adapter keeps the
 * difference-family guard and a sparse producer for its signed certificate. */
export function proposeFixedDifference(
  scope: Scope,
  budget: Budget,
  owner: ShadowStorage,
) {
  if (!admitDifferenceScope(scope, budget)) return undefined;
  const family = differenceRows(scope, budget, owner);
  if (!family) return undefined;
  const solved = solveSingleton(scope, budget);
  if (solved.kind === "unfixed") return undefined;
  if (solved.kind === "execution-error")
    throw new Error("Singleton budget operation failed");
  if (solved.kind !== "singleton") return admit<never>(() => solved);
  const pins = unaryPivots(solved, family);
  if (!pins || solved.point.some(({ denominator }) => denominator !== 1n)) {
    solved.release();
    return undefined;
  }
  return { ...proof(scope, solved, family, pins), release: solved.release };
}
