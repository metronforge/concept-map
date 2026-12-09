import type { Budget } from "../math/budget.js";
import type { Scope } from "../math/scope.js";
import { admit, type ShadowStorage } from "../shadow/work.js";
import { admitDifferenceScope, difference, type Difference } from "./rows.js";

const q = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });

function anchors(rows: readonly Difference[], count: number) {
  const pins: (Difference | undefined)[] = Array(count + 1).fill(undefined);
  const positions: bigint[] = Array(count + 1).fill(0n);
  for (const row of rows) {
    if (row.occurrence.row.relation !== "eq" || (row.from && row.to)) continue;
    const index = row.from || row.to;
    if (pins[index]) continue;
    pins[index] = row;
    positions[index] = row.from ? row.bound : -row.bound;
  }
  if (pins.slice(1).some((pin) => !pin)) return undefined;
  return { pins, positions };
}

function contradiction(
  scope: Scope,
  row: Difference,
  direction: 1n | -1n,
  pins: readonly (Difference | undefined)[],
) {
  const terms = [
    { occurrence: row.occurrence, weight: q(direction, row.scale) },
  ];
  for (const [index, sign] of [
    [row.from, -direction],
    [row.to, direction],
  ] as const) {
    const pin = pins[index];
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

/** Unit-grid E0 only: an original unary equality must fix every coordinate.
 * Both successful points and contradictions go through independent replay. */
export function proposeFixedDifference(
  scope: Scope,
  budget: Budget,
  owner: ShadowStorage,
) {
  if (!admitDifferenceScope(scope, budget)) return undefined;
  const { ledger, space } = scope.model;
  const count = space.coordinates.length;
  const rowsCount = ledger.occurrences.length;
  // A bounded signed input can reach -2^53. Anchor negation followed
  // by subtraction needs up to 56 signed bits. Before inspecting a third
  // nonzero value the shape check rejects its repeated sign. Charge dense
  // structural visits above, and admit numeric work for at most two terms,
  // normalization, point substitution and a possible signed certificate.
  admit(() => budget.arithmetic(54, 56n, 16 * rowsCount));
  owner.reserve(3 * count + 6 * rowsCount + 7);
  const rows = [];
  for (const item of ledger.occurrences) {
    const row = difference(item, true);
    if (!row) return undefined;
    rows.push(row);
  }
  const fixed = anchors(rows, count);
  if (!fixed) return undefined;
  const { positions, pins } = fixed;
  for (const row of rows) {
    const value = positions[row.from]! - positions[row.to]!;
    if (value > row.bound) return contradiction(scope, row, 1n, pins);
    if (value < row.bound && row.occurrence.row.relation === "eq")
      return contradiction(scope, row, -1n, pins);
  }
  return {
    proposition: "nonempty",
    proof: {
      scope,
      rule: "membership",
      point: positions.slice(1).map((x) => q(x)),
    },
  } as const;
}
