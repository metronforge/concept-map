import { admitDifferenceScope } from "../difference/rows.js";
import type { Budget } from "../math/budget.js";
import type { Occurrence } from "../math/formula.js";
import { expectProof } from "../math/proof-context.js";
import { verify } from "../math/proof.js";
import { requireScope, type Scope } from "../math/scope.js";
import { ratio } from "../relations/rational.js";
import { admit, type ShadowStorage } from "../shadow/work.js";

type Term = readonly [axis: number, coefficient: bigint];
const boundLimit = 1n << 53n;

interface Equality {
  readonly bound: bigint;
  readonly terms: readonly Term[];
}

function equality({ row }: Occurrence): Equality | undefined {
  if (
    row.bound.denominator !== 1n ||
    row.bound.numerator < -boundLimit ||
    row.bound.numerator >= boundLimit
  )
    return undefined;
  const terms: Term[] = [];
  for (const [axis, { numerator, denominator }] of row.coefficients.entries()) {
    if (denominator !== 1n || numerator < -128n || numerator > 128n)
      return undefined;
    if (numerator !== 0n) terms.push([axis, numerator]);
  }
  return { bound: row.bound.numerator, terms };
}

function partition(rows: readonly Occurrence[]) {
  const anchors = new Map<number, bigint>();
  const interpolations: Equality[] = [];
  for (const occurrence of rows) {
    if (occurrence.row.relation !== "eq") continue;
    const row = equality(occurrence);
    if (!row) return undefined;
    if (row.terms.length === 3) {
      interpolations.push(row);
    } else {
      const [term] = row.terms;
      if (row.terms.length !== 1 || term?.[1] !== 2n || anchors.has(term[0]))
        return undefined;
      anchors.set(term[0], row.bound);
    }
  }
  if (anchors.size !== 4 || interpolations.length !== 2) return undefined;
  return { anchors, interpolations };
}

function pivot(row: Equality, anchors: ReadonlyMap<number, bigint>) {
  const free = row.terms.filter(([axis]) => !anchors.has(axis));
  if (free.length !== 1) return undefined;
  const [axis] = free[0]!;
  return row.terms.every(([other]) => other % 2 === axis % 2)
    ? free[0]
    : undefined;
}

/** Check full rank from actual applicable rows before solving any value.
 * Four distinct unary pivots and two distinct pivots on the same remaining
 * node form a triangular system with six nonzero diagonal entries. */
function complete(rows: readonly Occurrence[]) {
  const stage = partition(rows);
  if (!stage) return undefined;
  const { anchors, interpolations } = stage;
  const [first, second] = interpolations.map((row) => pivot(row, anchors));
  if (
    !first ||
    !second ||
    first[0] === second[0] ||
    Math.floor(first[0] / 2) !== Math.floor(second[0] / 2)
  )
    return undefined;
  return { anchors, interpolations, pivots: [first, second] };
}

function evaluate({
  anchors,
  interpolations,
  pivots,
}: NonNullable<ReturnType<typeof complete>>) {
  const point = Array.from({ length: 6 }, (_, axis) =>
    ratio(anchors.get(axis) ?? 0n, 2n),
  );
  for (const [i, row] of interpolations.entries()) {
    const [axis, coefficient] = pivots[i]!;
    const twice = row.terms.reduce(
      (value, [index, weight]) => value - weight * (anchors.get(index) ?? 0n),
      2n * row.bound,
    );
    point[axis] = ratio(twice, 2n * coefficient);
  }
  return point;
}

/** The complete rational equality layer has one possible point. The
 * independent verifier still checks all original formula rows and the
 * requested grid, or separately checks rational membership for off-grid. */
export function checkSingleton(
  scope: Scope,
  budget: Budget,
  owner: ShadowStorage,
) {
  const { model } = requireScope(scope);
  const { occurrences } = model.ledger;
  if (
    model.space.coordinates.length !== 6 ||
    (occurrences.length !== 6 && occurrences.length !== 7) ||
    !admitDifferenceScope(scope, budget)
  )
    return { kind: "unsupported", reason: "singleton-scope" } as const;
  owner.reserve(64);
  const completeShape = complete(occurrences);
  if (!completeShape) return { kind: "unfixed" } as const;
  // Each bound is a signed 54-bit value, coefficients are at most 128,
  // and the denominator used for normalization is at most 256. The bound
  // covers two substituted anchor terms, their sum and bounded Euclid work.
  admit(() => budget.arithmetic(54, 64n, 96));
  const point = evaluate(completeShape);
  const onGrid = point.every(({ denominator }) => denominator === 1n);
  const expected = expectProof(
    scope,
    onGrid ? "nonempty" : "rational-nonempty",
  );
  const outcome = verify(
    expected,
    { scope, rule: "membership", point },
    budget,
  );
  return outcome.kind === "checked" && !onGrid
    ? ({ kind: "off-grid", claim: outcome.claim } as const)
    : outcome;
}
