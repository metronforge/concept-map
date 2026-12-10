import { gridOwner } from "./stated-grid-owner.js";
import type { Budget } from "./math/budget.js";
import { gridArithmetic } from "./math/grid-arithmetic.js";
import { inspectGrid, type GridView } from "./math/grid-lattice.js";
import { checkGridPoint } from "./math/grid-search.js";
import { inspectClaim } from "./math/proof.js";
import type { Scope } from "./math/scope.js";
import { exactTicks } from "./relations/space.js";
import { admit } from "./shadow/work.js";
import type { StatedSourceAuthority } from "./stated-authority-types.js";
import type { LayoutBox } from "./types.js";

type Boxes = Readonly<Record<string, Readonly<LayoutBox>>>;

type Point = NonNullable<ReturnType<typeof originalTicks>>;
type Lattice = Extract<
  NonNullable<ReturnType<typeof inspectGrid>>,
  { kind: "lattice" }
>;

function originalTicks(authority: StatedSourceAuthority, boxes: Boxes) {
  const { nodes } = authority.compiled.measurement;
  if (Object.keys(boxes).length !== nodes.length) return;
  const ticks: bigint[] = [];
  for (const { id, attachment } of nodes) {
    const box = boxes[id];
    if (box?.[2] !== attachment[0] || box[3] !== attachment[1]) return;
    const x = exactTicks(box[0]);
    const y = exactTicks(box[1]);
    if (x === undefined || y === undefined) return;
    ticks.push(x, y);
  }
  return ticks;
}

function parameters(
  layer: Lattice,
  point: Point,
  op: ReturnType<typeof gridArithmetic>,
) {
  const values: bigint[] = [];
  for (const [j, column] of layer.basis.entries()) {
    const axis = column.findIndex(
      ({ numerator, denominator }, i) =>
        numerator === 1n &&
        denominator === 1n &&
        layer.basis.every((other, k) => k === j || other[i]!.numerator === 0n),
    );
    if (axis < 0) return;
    const base = layer.point[axis]!;
    if (base.denominator !== 1n) return;
    values.push(op.int.subtract(point[axis]!, base.numerator));
  }
  return values;
}

function qualifies(layer: ReturnType<typeof inspectGrid>): layer is Lattice {
  return (
    layer?.kind === "lattice" &&
    layer.basis.length > 0 &&
    layer.basis.length < layer.point.length
  );
}

function checked(
  budget: Budget,
  evidenceBudget: Budget,
  scope: Scope,
  view: GridView,
  point: Point,
) {
  const layer = inspectGrid(view);
  if (!qualifies(layer)) return;
  const width = point.length;
  // Bound the simple pivot-row scan before it starts.
  admit(() => budget.charge({ work: width ** 3 }));
  const lease = admit(() => budget.allocate(width));
  try {
    const values = parameters(layer, point, gridArithmetic(budget));
    if (!values) return;
    const result = checkGridPoint(view, scope, values, budget, evidenceBudget);
    if (result.kind === "stale") return "stale";
    if (result.kind !== "checked") return;
    const evidence = inspectClaim(result.claim);
    if (
      result.claim.expected.scope === scope &&
      result.claim.expected.proposition === "nonempty" &&
      evidence?.kind === "member" &&
      evidence.point.length === point.length &&
      evidence.point.every(
        ({ numerator, denominator }, i) =>
          denominator === 1n && numerator === point[i],
      )
    )
      return result.claim;
    result.claim.release();
  } finally {
    lease.release();
  }
}

function admittedScope({ compiled }: StatedSourceAuthority) {
  const { domain } = compiled.scope;
  return (
    domain.kind === "grid" &&
    domain.step.numerator === 1n &&
    domain.step.denominator === 1n
  );
}

function probe(
  authority: StatedSourceAuthority,
  budget: Budget,
  scope: Scope,
  boxes: Boxes,
  current: () => GridView | undefined,
  develop: (scope: Scope) => GridView | undefined,
) {
  const { compiled } = authority;
  const width = 2 * compiled.measurement.nodes.length;
  admit(() => budget.charge({ work: width }));
  const owner = admit(() => budget.allocate(width));
  try {
    const point = originalTicks(authority, boxes);
    if (!point) return;
    const view = current() ?? develop(compiled.scope);
    if (!view) return;
    const result = checked(budget, authority.budget, scope, view, point);
    if (result !== "stale") return result;
    const next = develop(scope);
    if (!next) return;
    const retry = checked(budget, authority.budget, scope, next, point);
    return retry === "stale" ? undefined : retry;
  } finally {
    owner.release();
  }
}

/** Reuse an original-grid equality view only as a checked way to admit the
 * already proposed representative. An unsuccessful lift leaves policy alone. */
export function statedGrid(authority: StatedSourceAuthority) {
  const initial = authority.compiled.scope;
  const enabled = admittedScope(authority);
  const owner = gridOwner(authority.budget);
  return {
    release: owner.release,
    check(scope: Scope, boxes: Boxes) {
      if (
        !enabled ||
        scope.model !== initial.model ||
        scope.domain !== initial.domain
      )
        return;
      try {
        const result = probe(
          authority,
          owner.budget(),
          scope,
          boxes,
          owner.current,
          owner.develop,
        );
        if (result) return result;
      } catch {
        // The established scoped proof remains the fallback.
      }
      owner.release();
    },
  };
}
