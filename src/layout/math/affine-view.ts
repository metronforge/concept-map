import type { AffineState } from "../relations/affine-state.js";
import type { Rational } from "../relations/rational.js";
import type { ExecutionBudget } from "./affine-account.js";
import { affineLifetime, guardAffineBudget } from "./affine-lifetime.js";
import type { scopeRows } from "./affine-scope-rows.js";
import type { Budget } from "./budget.js";
import type { Occurrence } from "./formula.js";
import type { Scope } from "./scope.js";

export interface AffineView {
  readonly scope: Scope;
  readonly point: readonly Rational[];
  readonly kernel: readonly (readonly Rational[])[];
  readonly equalities: readonly Occurrence[];
  readonly inequalities: readonly Occurrence[];
  readonly complete: boolean;
  readonly release: () => void;
}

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
  readonly projection: { value?: Projection };
  readonly lifetime: ReturnType<typeof affineLifetime>;
}

export interface BorrowedAffineView {
  readonly view: AffineView;
  readonly budget: ExecutionBudget;
  readonly state: AffineState;
  readonly projection: LiveView["projection"];
}

// A tombstone retains validation without retaining the closed view's runtime state.
const views = new WeakMap<AffineView, LiveView | null>();

export function belongsToBudget(view: AffineView, budget: Budget): boolean {
  return views.get(view)?.budget === budget;
}

export function withAffineBorrow<T>(
  view: AffineView,
  run: (input: BorrowedAffineView) => T,
  otherActive: () => boolean = () => true,
): T | { readonly kind: "closed" } {
  const live = views.get(view);
  if (live === undefined) throw new TypeError("Expected an issued affine view");
  if (!live) return { kind: "closed" };
  if (live.budget.snapshot().closed) {
    view.release();
    return { kind: "closed" };
  }
  return live.lifetime.borrow(() =>
    run({
      view,
      state: live.state,
      projection: live.projection,
      budget: guardAffineBudget(
        live.budget,
        () => live.lifetime.active() && otherActive(),
      ),
    }),
  );
}

export function ownedVector(vector: readonly Rational[]): readonly Rational[] {
  return Object.freeze(vector.map((value) => Object.freeze({ ...value })));
}

export function issueView(
  budget: Budget,
  scope: Scope,
  state: AffineState,
  rows: ReturnType<typeof scopeRows>,
): AffineView {
  const projection: LiveView["projection"] = {};
  const lifetime = affineLifetime(() => {
    projection.value?.release();
    delete projection.value;
    for (const lease of rows.leases) lease.release();
  });
  const view = Object.freeze({
    scope,
    point: ownedVector(state.point),
    kernel: Object.freeze(state.kernel.map(ownedVector)),
    equalities: Object.freeze(rows.equalities),
    inequalities: Object.freeze(rows.inequalities),
    complete: rows.complete,
    release: () => {
      views.set(view, null);
      lifetime.close();
    },
  });
  views.set(
    view,
    Object.freeze({
      budget,
      projection,
      lifetime,
      state: Object.freeze({
        point: view.point,
        kernel: view.kernel,
        rows: Object.freeze(state.rows.map((row) => Object.freeze(row))),
        duals: Object.freeze(state.duals.map(ownedVector)),
      }),
    }),
  );
  return view;
}
