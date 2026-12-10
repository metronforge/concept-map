import type { Budget } from "./math/budget.js";
import { deriveGrid, type GridView } from "./math/grid-lattice.js";
import type { Scope } from "./math/scope.js";
import { admit } from "./shadow/work.js";

export function optionalBudget(parent: Budget) {
  const { available, storage } = parent.snapshot();
  // Leave at least two thirds of the available logical capacity for the
  // ordinary proposal and routing. Settle denied optional work immediately.
  return admit(() =>
    parent.reserve({
      counters: Object.fromEntries(
        Object.entries(available).map(([key, value]) => [
          key,
          Math.floor(value / 3),
        ]),
      ),
      storage: Math.floor(
        (storage.limit - storage.live - storage.reserved) / 3,
      ),
    }),
  );
}

export function gridOwner(parent: Budget) {
  let budget: Budget | undefined;
  let view: GridView | undefined;
  return {
    budget: () => (budget ??= optionalBudget(parent)),
    current: () => view,
    develop(scope: Scope) {
      view?.release();
      const built = deriveGrid(scope, budget!);
      view = built.kind === "checked" ? built.view : undefined;
      return view;
    },
    release() {
      view?.release();
      budget?.finish();
      view = undefined;
      budget = undefined;
    },
  };
}
