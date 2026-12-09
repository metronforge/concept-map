import type { Budget } from "../math/budget.js";
import { deriveGrid, inspectGrid } from "../math/grid-lattice.js";
import { searchGridView } from "../math/grid-search.js";
import type { Scope } from "../math/scope.js";

export function checkLattice(scope: Scope, budget: Budget) {
  const computed = deriveGrid(scope, budget);
  if (computed.kind !== "checked") return computed;
  const { view } = computed;
  let keep = false;
  try {
    const layer = inspectGrid(view);
    if (!layer) return { kind: "closed" } as const;
    if (layer.kind === "excluded") {
      keep = true;
      return { kind: "grid-excluded", view } as const;
    }
    // The application has no additional representative policy: this path
    // accepts only a complete equality lattice with one original point.
    if (layer.basis.length) return { kind: "unfixed" } as const;
    return searchGridView(view, scope, [[]], budget);
  } finally {
    if (!keep) view.release();
  }
}
