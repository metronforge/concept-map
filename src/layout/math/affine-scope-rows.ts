import type { StorageLease } from "./budget.js";
import type { Formula, Occurrence } from "./formula.js";
import { useBudget, type ExecutionBudget } from "./affine-account.js";
import type { Scope } from "./scope.js";

type Rows = {
  readonly equalities: Occurrence[];
  readonly inequalities: Occurrence[];
  readonly leases: StorageLease[];
  complete: boolean;
};

function visit(budget: ExecutionBudget, rows: Rows, root: Formula) {
  const pending: { formula: Formula; lease: StorageLease }[] = [];
  let next: Formula | undefined = root;
  try {
    while (next) {
      useBudget(() => budget.charge({ booleanNodes: 1 }));
      if (next.kind === "atom") {
        rows.leases.push(useBudget(() => budget.allocate(1)));
        (next.occurrence.row.relation === "eq"
          ? rows.equalities
          : rows.inequalities
        ).push(next.occurrence);
      } else if (next.kind === "and") {
        for (const formula of next.children)
          pending.push({ formula, lease: useBudget(() => budget.allocate(1)) });
      } else if (next.kind !== "true") rows.complete = false;
      const item = pending.pop();
      item?.lease.release();
      next = item?.formula;
    }
  } finally {
    for (const item of pending) item.lease.release();
  }
}

/** Only rows entailed by a conjunctive path are materialized. */
export function scopeRows(budget: ExecutionBudget, scope: Scope): Rows {
  const rows: Rows = {
    complete: true,
    equalities: [],
    inequalities: [],
    leases: [],
  };
  try {
    for (const { formula } of scope.model.ledger.groups)
      visit(budget, rows, formula);
    visit(budget, rows, scope.branch);
    visit(budget, rows, scope.selection);
    return rows;
  } catch (error) {
    for (const lease of rows.leases) lease.release();
    throw error;
  }
}
