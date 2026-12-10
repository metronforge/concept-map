import {
  emptyState,
  insertRow,
  type AffineState,
} from "../relations/affine-state.js";
import { ratio, type Rational } from "../relations/rational.js";
import {
  account,
  allocation,
  budgetedArithmetic,
  useBudget,
  type Unfinished,
  type ExecutionBudget,
} from "./affine-account.js";
import {
  belongsToBudget,
  issueView,
  withAffineBorrow,
  type AffineView,
} from "./affine-view.js";
import { scopeRows } from "./affine-scope-rows.js";
import { requireBudget, type Budget, type StorageLease } from "./budget.js";
import type { Occurrence } from "./formula.js";
import { requireScope, retainedBranchSlots, type Scope } from "./scope.js";

export interface WeightedOccurrence {
  readonly occurrence: Occurrence;
  readonly weight: ReturnType<typeof ratio>;
}

export type AffineReduction =
  | { readonly kind: "view"; readonly view: AffineView }
  | {
      readonly kind: "linear-candidate";
      readonly terms: readonly WeightedOccurrence[];
      readonly scope: Scope;
      readonly release: () => void;
    }
  | Unfinished;

function releaseAll(leases: readonly StorageLease[]) {
  for (const lease of leases) lease.release();
}

function build(
  budget: Budget,
  scope: Scope,
  rows: ReturnType<typeof scopeRows>,
): AffineReduction {
  const n = scope.model.space.coordinates.length;
  const d = BigInt(n);
  const op = budgetedArithmetic(budget);
  let state = emptyState(n);
  for (const [id, occurrence] of rows.equalities.entries()) {
    useBudget(() => budget.charge({ work: 1 }));
    const scratch = allocation(budget, 4n * (d + 1n) * (d + 1n));
    try {
      const step = insertRow(
        state,
        {
          id,
          cells: occurrence.row.coefficients,
          constant: occurrence.row.bound,
        },
        op,
      );
      if (step.kind !== "contradictory") {
        state = step.state;
        continue;
      }
      return contradiction(scope, rows, occurrence, step, op.negate);
    } finally {
      scratch.release();
    }
  }
  return { kind: "view", view: issueView(budget, scope, state, rows) };
}

function contradiction(
  scope: Scope,
  rows: ReturnType<typeof scopeRows>,
  occurrence: Occurrence,
  step: Extract<ReturnType<typeof insertRow>, { kind: "contradictory" }>,
  negate: (value: Rational) => Rational,
): AffineReduction {
  const sign = step.residual.numerator > 0n ? 1n : -1n;
  const terms = step.combination.map(({ row, weight }) =>
    Object.freeze({
      occurrence: rows.equalities[row]!,
      weight: Object.freeze({
        ...(sign === 1n ? weight : negate(weight)),
      }),
    }),
  );
  terms.push(
    Object.freeze({ occurrence, weight: Object.freeze(ratio(-sign)) }),
  );
  return {
    kind: "linear-candidate",
    terms: Object.freeze(terms),
    scope,
    release: () => releaseAll(rows.leases),
  };
}

/** Reduce entailed equalities; the original scope remains the residual authority. */
export function reduceAffine(scope: Scope, budget: Budget): AffineReduction {
  requireScope(scope);
  requireBudget(budget);
  return account(() => {
    const dimension = scope.model.space.coordinates.length;
    useBudget(() => budget.checkDimension(dimension));
    const rows = scopeRows(budget, scope);
    try {
      retainView(budget, scope, rows);
      return build(budget, scope, rows);
    } catch (error) {
      releaseAll(rows.leases);
      throw error;
    }
  });
}

function retainView(
  budget: ExecutionBudget,
  scope: Scope,
  rows: ReturnType<typeof scopeRows>,
): void {
  const d = BigInt(scope.model.space.coordinates.length);
  rows.leases.push(
    allocation(
      budget,
      6n * (d + 1n) * (d + 1n) + BigInt(retainedBranchSlots(scope)),
    ),
  );
}

/** Keep only the established equality reduction across a changed selection.
 * Re-extract all residual predicates and compare exact original equalities
 * before copying the immutable basis into a separately owned target view. */
export function rebindAffineSelection(
  prior: AffineView,
  target: Scope,
  budget: Budget,
): Extract<AffineReduction, { kind: "view" }> | Unfinished | { kind: "stale" } {
  requireScope(target);
  requireBudget(budget);
  const source = prior.scope;
  if (
    !belongsToBudget(prior, budget) ||
    source.model !== target.model ||
    source.domain !== target.domain ||
    source.branch.kind !== "true" ||
    target.branch.kind !== "true"
  )
    return { kind: "stale" };
  return withAffineBorrow(prior, ({ budget: guarded, state }) =>
    account(() => {
      const rows = scopeRows(guarded, target);
      let transferred = false;
      try {
        useBudget(() => guarded.charge({ work: rows.equalities.length }));
        if (
          rows.equalities.length !== prior.equalities.length ||
          rows.equalities.some((row, i) => row !== prior.equalities[i])
        )
          return { kind: "stale" } as const;
        retainView(guarded, target, rows);
        const view = issueView(budget, target, state, rows);
        transferred = true;
        return { kind: "view", view } as const;
      } finally {
        if (!transferred) releaseAll(rows.leases);
      }
    }),
  );
}
