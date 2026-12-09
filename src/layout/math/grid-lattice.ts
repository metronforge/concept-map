import { requireBudget, type Budget, type StorageLease } from "./budget.js";
import { gridArithmetic, gridStorage } from "./grid-arithmetic.js";
import { gridPremises, type GridPremise } from "./grid-equalities.js";
import { checkedLayer, type GridLayer } from "./grid-layer.js";
import { admit, replayStop } from "./proof-work.js";
import { requireScope, retainedBranchSlots, type Scope } from "./scope.js";
export type { GridLayer } from "./grid-layer.js";

export interface GridView {
  readonly scope: Scope;
  readonly release: () => void;
}

interface LiveGrid {
  readonly budget: Budget;
  readonly premises: readonly GridPremise[];
  readonly layer: GridLayer;
}

interface Borrow {
  readonly read: () => LiveGrid | undefined;
  readonly closed: () => boolean;
  readonly use: <T>(run: () => T) => T;
}

const issuedViews = new WeakMap<GridView, Borrow>();

function issueGrid(
  scope: Scope,
  owner: StorageLease,
  live: LiveGrid,
): GridView {
  const read = owner.hold(live);
  let disposed = false;
  let active = 0;
  const release = () => {
    disposed = true;
    if (active === 0) owner.release();
  };
  const view = Object.freeze({ scope, release });
  issuedViews.set(view, {
    read,
    closed: () => disposed || read() === undefined,
    use: (run) => {
      active++;
      try {
        return run();
      } finally {
        active--;
        if (disposed && active === 0) owner.release();
      }
    },
  });
  return view;
}

/** A borrowed payload is readable only for its live, explicitly paid view. */
export function inspectGrid(view: GridView): GridLayer | undefined {
  const owned = issuedViews.get(view);
  return owned && !owned.closed() ? owned.read()?.layer : undefined;
}

export function borrowGrid<T>(
  view: GridView,
  budget: Budget,
  run: (live: LiveGrid, closed: () => boolean) => T,
): T | undefined {
  const owned = issuedViews.get(view);
  const live = owned?.read();
  if (!owned || owned.closed() || !live || live.budget !== budget)
    return undefined;
  return owned.use(() => run(live, owned.closed));
}

type GridResult =
  | { readonly kind: "checked"; readonly view: GridView }
  | { readonly kind: "unsupported" }
  | NonNullable<ReturnType<typeof replayStop>>;

function layerStorage(width: bigint, rows: bigint): bigint {
  // Normalized rows, H, V, W, their replay transposes and working vectors.
  return 2n * rows * width + 5n * width * width + 10n * (rows + width + 1n);
}

function retainedGridStorage(
  width: number,
  rows: number,
  scope: Scope,
): bigint {
  return (
    BigInt(width) * BigInt(width + 1) +
    3n * BigInt(rows) +
    1n +
    BigInt(retainedBranchSlots(scope))
  );
}

function buildGrid(
  scope: Scope,
  domain: Extract<Scope["domain"], { kind: "grid" }>,
  budget: Budget,
  leases: StorageLease[],
): GridView {
  const width = scope.model.space.coordinates.length;
  admit(() => budget.checkDimension(width));
  const premises = gridPremises(scope, budget, (slots) =>
    leases.push(admit(() => budget.allocate(slots))),
  );
  admit(() => budget.checkDimension(premises.length + width));
  leases.push(
    gridStorage(budget, layerStorage(BigInt(width), BigInt(premises.length))),
  );
  const owner = gridStorage(
    budget,
    retainedGridStorage(width, premises.length, scope),
  );
  try {
    const layer = checkedLayer(
      scope,
      domain,
      premises,
      gridArithmetic(budget),
      budget,
    );
    admit(() => budget.checkpoint());
    return issueGrid(scope, owner, {
      budget,
      premises: Object.freeze(premises),
      layer,
    });
  } catch (error) {
    owner.release();
    throw error;
  }
}

/** Derive only the equality layer. No full-scope feasibility is inferred. */
export function deriveGrid(scope: Scope, budget: Budget): GridResult {
  requireScope(scope);
  requireBudget(budget);
  const { domain } = scope;
  if (domain.kind !== "grid") return { kind: "unsupported" };
  const leases: StorageLease[] = [];
  try {
    return { kind: "checked", view: buildGrid(scope, domain, budget, leases) };
  } catch (error) {
    const stop = replayStop(error);
    if (stop) return stop;
    throw error;
  } finally {
    for (const lease of leases) lease.release();
  }
}
