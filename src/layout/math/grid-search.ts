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

function checkLift(
  scope: Scope,
  layer: Extract<GridLayer, { kind: "lattice" }>,
  parameters: unknown,
  budget: Budget,
  closed: () => boolean,
  evidenceBudget = budget,
): Verdict | { readonly kind: "closed" } {
  if (closed()) return { kind: "closed" };
  const scratch = gridStorage(
    budget,
    1n + BigInt(layer.point.length + layer.basis.length),
  );
  try {
    const point = lift(layer, parameters, budget);
    if (closed()) return { kind: "closed" };
    const result = verify(
      expectProof(scope, "nonempty"),
      { scope, rule: "membership", point },
      evidenceBudget,
    );
    if (!closed()) return result;
    if (result.kind === "checked") result.claim.release();
    return { kind: "closed" };
  } finally {
    scratch.release();
  }
}

function search(
  scope: Scope,
  layer: Extract<GridLayer, { kind: "lattice" }>,
  choices: unknown,
  budget: Budget,
  closed: () => boolean,
): GridSearch {
  const candidates = array(choices);
  const length = arrayLength(candidates);
  for (let i = 0; i < length; i++) {
    if (closed()) return { kind: "closed" };
    admit(() => budget.charge({ branchVisits: 1, work: 1 }));
    const result = checkLift(
      scope,
      layer,
      field(candidates, i),
      budget,
      closed,
    );
    if (result.kind !== "rejected") return result;
  }
  return { kind: closed() ? "closed" : "search-miss" };
}

type Admission<T> = (
  layer: Extract<GridLayer, { kind: "lattice" }>,
  closed: () => boolean,
) => T;

function withApplicableLayer<
  T extends GridSearch | { readonly kind: "rejected" },
>(
  view: GridView,
  target: Scope,
  budget: Budget,
  run: Admission<T>,
): T | Exclude<GridSearch, Verdict> {
  requireScope(target);
  requireBudget(budget);
  try {
    return (
      borrowGrid<T | Exclude<GridSearch, Verdict>>(
        view,
        budget,
        ({ premises, layer }, closed) => {
          if (!matches(view.scope, target, budget, premises))
            return { kind: "stale" };
          if (closed()) return { kind: "closed" };
          if (layer.kind === "excluded") return { kind: "excluded-layer" };
          return run(layer, closed);
        },
      ) ?? { kind: "stale" }
    );
  } catch (error) {
    const stop = replayStop(error);
    if (stop) return stop;
    throw error;
  }
}

/** Check the lift of one already determined parameter vector. This performs
 * no candidate enumeration or parameter search and authorizes no exclusion. */
export function checkGridPoint(
  view: GridView,
  target: Scope,
  parameters: unknown,
  budget: Budget,
  evidenceBudget = budget,
): GridSearch | { readonly kind: "rejected" } {
  requireBudget(evidenceBudget);
  if (evidenceBudget.invocation !== budget.invocation) return { kind: "stale" };
  return withApplicableLayer(view, target, budget, (layer, closed) =>
    checkLift(target, layer, parameters, budget, closed, evidenceBudget),
  );
}

/** Explicit reuse in one invocation. Lift declared finite integer parameters
 * and replay the full target scope with P. A miss has no exclusion authority. */
export function searchGridView(
  view: GridView,
  target: Scope,
  choices: unknown,
  budget: Budget,
): GridSearch {
  return withApplicableLayer(view, target, budget, (layer, closed) =>
    search(target, layer, choices, budget, closed),
  );
}
