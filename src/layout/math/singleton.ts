import {
  account,
  allocation,
  useBudget,
  type Unfinished,
} from "./affine-account.js";
import { scopeRows } from "./affine-scope-rows.js";
import { requireBudget, type Budget, type StorageLease } from "./budget.js";
import { requireScope, retainedBranchSlots, type Scope } from "./scope.js";
import {
  orderPivots,
  substitutePivots,
  type SingletonPivot,
} from "./singleton-pivots.js";
import type { ExactVector } from "./values.js";

type Result =
  | Readonly<{
      kind: "singleton";
      scope: Scope;
      point: ExactVector;
      pivots: readonly SingletonPivot[];
      release: () => void;
    }>
  | { readonly kind: "unfixed" }
  | Unfinished;

function singleton(
  lease: StorageLease,
  scope: Scope,
  point: ExactVector,
  pivots: readonly SingletonPivot[],
): Result {
  const payload = lease.hold({ scope, point, pivots });
  const live = () => {
    const value = payload();
    if (!value) throw new TypeError("Released singleton candidate");
    return value;
  };
  return Object.freeze({
    kind: "singleton",
    get scope() {
      return live().scope;
    },
    get point() {
      return live().point;
    },
    get pivots() {
      return live().pivots;
    },
    release: () => {
      lease.release();
    },
  });
}

/**
 * Each applicable original equality fixes its remaining coordinate after
 * preceding pivots. Full coverage forces at most one rational point. This
 * operation does not establish membership, even when all axes were fixed.
 * Unfixed indicates no complete ordered pivots, even if another method could
 * establish full rank.
 */
export function solveSingleton(scope: Scope, budget: Budget): Result {
  const dimension = requireScope(scope).model.space.coordinates.length;
  requireBudget(budget);
  return account(() => {
    useBudget(() => budget.checkDimension(dimension));
    const rows = scopeRows(budget, scope);
    try {
      const retained = allocation(
        budget,
        4n * BigInt(dimension) + BigInt(retainedBranchSlots(scope)) + 1n,
      );
      let kept = false;
      try {
        const pivots = orderPivots(budget, rows.equalities, dimension);
        if (!pivots) return { kind: "unfixed" };
        const point = substitutePivots(budget, pivots);
        useBudget(() => budget.checkpoint());
        const result = singleton(retained, scope, point, pivots);
        kept = true;
        return result;
      } finally {
        if (!kept) retained.release();
      }
    } finally {
      for (const lease of rows.leases) lease.release();
    }
  });
}
