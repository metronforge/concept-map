import { requireBudget, type Budget, type StorageLease } from "./budget.js";
import { gridArithmetic, gridStorage } from "./grid-arithmetic.js";
import { gridPremises, sameGridPremise } from "./grid-equalities.js";
import { borrowGrid, type GridLayer, type GridView } from "./grid-lattice.js";
import { array, arrayLength, field } from "./input.js";
import { verify, type Verdict } from "./proof.js";
import { expectProof } from "./proof-context.js";
import { admit, replayStop } from "./proof-work.js";
import { requireScope, type Scope } from "./scope.js";

function matches(
  source: Scope,
  target: Scope,
  budget: Budget,
  prior: readonly Parameters<typeof sameGridPremise>[1][],
): boolean {
  if (source === target) return true;
  if (
    source.domain !== target.domain ||
    source.model.measurement !== target.model.measurement
  )
    return false;
  const paid: StorageLease[] = [];
  try {
    const current = gridPremises(target, budget, (slots) =>
      paid.push(admit(() => budget.allocate(slots))),
    );
    return (
      prior.length === current.length &&
      prior.every((premise, i) => sameGridPremise(budget, premise, current[i]!))
    );
  } finally {
    for (const lease of paid) lease.release();
  }
}

function lift(
  layer: Extract<GridLayer, { kind: "lattice" }>,
  raw: unknown,
  budget: Budget,
) {
  const values = array(raw);
  if (arrayLength(values) !== layer.basis.length)
    throw new RangeError("Wrong lattice parameter dimension");
  const op = gridArithmetic(budget);
  const parameters = Array.from({ length: layer.basis.length }, (_, j) => {
    op.work(1);
    const numerator = field(values, j);
    if (typeof numerator !== "bigint")
      throw new TypeError("Expected integer parameter");
    return { numerator, denominator: 1n };
  });
  return layer.point.map((coordinate, i) =>
    layer.basis.reduce(
      (value, column, j) =>
        op.sum(value, op.product(column[i]!, parameters[j]!)),
      coordinate,
    ),
  );
}

type GridSearch =
  | Exclude<Verdict, { kind: "rejected" }>
  | NonNullable<ReturnType<typeof replayStop>>
  | { readonly kind: "stale" | "search-miss" | "excluded-layer" };

function search(
  scope: Scope,
  layer: Extract<GridLayer, { kind: "lattice" }>,
  choices: unknown,
  budget: Budget,
  closed: () => boolean,
): GridSearch {
  const candidates = array(choices);
  const length = arrayLength(candidates);
  const expected = expectProof(scope, "nonempty");
  for (let i = 0; i < length; i++) {
    if (closed()) return { kind: "closed" };
    admit(() => budget.charge({ branchVisits: 1, work: 1 }));
    const scratch = gridStorage(
      budget,
      1n + BigInt(layer.point.length + layer.basis.length),
    );
    try {
      const point = lift(layer, field(candidates, i), budget);
      if (closed()) return { kind: "closed" };
      const result = verify(
        expected,
        { scope, rule: "membership", point },
        budget,
      );
      if (closed()) {
        if (result.kind === "checked") result.claim.release();
        return { kind: "closed" };
      }
      if (result.kind !== "rejected") return result;
    } finally {
      scratch.release();
    }
  }
  return { kind: closed() ? "closed" : "search-miss" };
}

/** Explicit reuse in one invocation. Lift declared finite integer parameters
 * and replay the full target scope with P. A miss has no exclusion authority. */
export function searchGridView(
  view: GridView,
  target: Scope,
  choices: unknown,
  budget: Budget,
): GridSearch {
  requireScope(target);
  requireBudget(budget);
  try {
    return (
      borrowGrid<GridSearch>(view, budget, ({ premises, layer }, closed) => {
        if (!matches(view.scope, target, budget, premises))
          return { kind: "stale" };
        if (closed()) return { kind: "closed" };
        if (layer.kind === "excluded") return { kind: "excluded-layer" }; // Only view.scope has checked exclusion.
        return search(target, layer, choices, budget, closed);
      }) ?? { kind: "stale" }
    );
  } catch (error) {
    const stop = replayStop(error);
    if (stop) return stop;
    throw error;
  }
}
