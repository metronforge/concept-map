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
} from "./affine-account.js";
import { scopeRows } from "./affine-scope-rows.js";
import { requireBudget, type Budget, type StorageLease } from "./budget.js";
import type { Occurrence } from "./formula.js";
import { requireScope, type Scope } from "./scope.js";

export interface WeightedOccurrence {
  readonly occurrence: Occurrence;
  readonly weight: ReturnType<typeof ratio>;
}

export interface AffineView {
  readonly scope: Scope;
  readonly point: readonly Rational[];
  readonly kernel: readonly (readonly Rational[])[];
  readonly equalities: readonly Occurrence[];
  readonly inequalities: readonly Occurrence[];
  readonly complete: boolean;
  readonly release: () => void;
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

export interface ProjectedRow {
  readonly cells: readonly Rational[];
  readonly bound: Rational;
}

interface Projection {
  readonly rows: readonly ProjectedRow[];
  readonly release: () => void;
}

interface LiveView {
  readonly budget: Budget;
  readonly state: AffineState;
  readonly projection: {
    value?: Projection;
    disposed: boolean;
  };
}

const views = new WeakMap<AffineView, LiveView>();

export function requireAffineView(view: AffineView) {
  const live = views.get(view);
  if (!live) throw new TypeError("Expected a live affine view");
  if (live.budget.snapshot().closed) disposeProjection(live.projection);
  return live;
}

function disposeProjection(slot: LiveView["projection"]) {
  slot.disposed = true;
  slot.value?.release();
  delete slot.value;
}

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
  return issueView(budget, scope, state, rows);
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

export function ownedVector(vector: readonly Rational[]): readonly Rational[] {
  return Object.freeze(vector.map((value) => Object.freeze({ ...value })));
}

function issueView(
  budget: Budget,
  scope: Scope,
  state: AffineState,
  rows: ReturnType<typeof scopeRows>,
): AffineReduction {
  const projection: LiveView["projection"] = { disposed: false };
  const view = Object.freeze({
    scope,
    point: ownedVector(state.point),
    kernel: Object.freeze(state.kernel.map(ownedVector)),
    equalities: Object.freeze(rows.equalities),
    inequalities: Object.freeze(rows.inequalities),
    complete: rows.complete,
    release: () => {
      views.delete(view);
      disposeProjection(projection);
      releaseAll(rows.leases);
    },
  });
  views.set(
    view,
    Object.freeze({
      budget,
      projection,
      state: Object.freeze({
        point: view.point,
        kernel: view.kernel,
        rows: Object.freeze(state.rows.map((row) => Object.freeze(row))),
        duals: Object.freeze(state.duals.map(ownedVector)),
      }),
    }),
  );
  return { kind: "view", view };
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
      const d = BigInt(dimension);
      rows.leases.push(allocation(budget, 6n * (d + 1n) * (d + 1n)));
      return build(budget, scope, rows);
    } catch (error) {
      releaseAll(rows.leases);
      throw error;
    }
  });
}
