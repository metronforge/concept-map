import type { Budget } from "../math/budget.js";
import type { Formula, Occurrence } from "../math/formula.js";
import { requireScope, type Scope } from "../math/scope.js";
import {
  laneGroupId,
  requireCompiledSource,
  type CompiledSource,
} from "../shadow/compile.js";
import { admit } from "../shadow/work.js";
import {
  appendItems,
  integer,
  projectedItem,
  type AxisDestination,
  type SourceItem,
} from "./stated-projection-item.js";
import type { DifferenceRelation } from "../math/types.js";
import type { Axis, RowOrigin } from "./stated-rows.js";

export interface Projection {
  readonly rows: readonly SourceItem[] | undefined;
  appendTo(
    dst: AxisDestination,
    axis: Axis,
    includePreferred: boolean,
    addRelation: (relation: DifferenceRelation, origin: RowOrigin) => void,
  ): boolean;
  release(): void;
}

const roles = new Set([
  "relation",
  "align",
  "between",
  "spacing",
  "spacing-minimum",
  "pin",
  "same-rank",
]);
type Position = readonly [id: string, axis: Axis];

function originOf(
  occurrence: Occurrence,
  strength: RowOrigin["strength"],
): RowOrigin {
  const [path, axis, role] = occurrence.origin.split(":");
  if (
    path === laneGroupId &&
    (axis === "x" || axis === "y") &&
    role === "lane-separation" &&
    strength === "required"
  )
    return {
      path: `lanes.${JSON.parse(occurrence.origin.slice(occurrence.origin.indexOf("[")))[1]}`,
      axis,
      role: "separation",
      strength,
      origin: "structural",
      tier: "contractual",
    };
  if (!path || (axis !== "x" && axis !== "y") || !role || !roles.has(role))
    throw new TypeError("Unsupported axis row provenance");
  return {
    path,
    axis,
    role: role as RowOrigin["role"],
    strength,
    origin: "authored",
    tier:
      strength === "preferred"
        ? "conditional"
        : role === "pin" || role === "same-rank"
          ? "contractual"
          : "authored",
  };
}

function projectFormula(
  formula: Formula,
  strength: RowOrigin["strength"],
  positions: readonly Position[],
  rows: SourceItem[],
): void {
  if (formula.kind === "true") return;
  if (formula.kind !== "and") throw new TypeError("Unsupported axis formula");
  for (const atom of formula.children) {
    if (atom.kind !== "atom") throw new TypeError("Unsupported axis premise");
    const { occurrence } = atom;
    const origin = originOf(occurrence, strength);
    const terms = occurrence.row.coefficients.flatMap((value, i) => {
      const coefficient = integer(value);
      if (!coefficient) return [];
      const [variable, axis] = positions[i]!;
      if (axis !== origin.axis) throw new TypeError("Mixed-axis source row");
      return [{ variable, coefficient }];
    });
    rows.push({ ...projectedItem(origin, occurrence, terms), occurrence });
  }
}

function liveProjection(
  live: () => readonly SourceItem[] | undefined,
  release: () => void,
): Projection {
  return Object.freeze<Projection>({
    get rows() {
      return live();
    },
    appendTo(dst, axis, includePreferred, addRelation) {
      const rows = live();
      if (!rows) return false;
      appendItems(rows, dst, axis, includePreferred, addRelation);
      return true;
    },
    release,
  });
}

export type ProjectionAttempt = Projection | "unresolved" | undefined;

export function projectStatedSource(
  compilation: CompiledSource,
  scope: Scope,
  budget: Budget,
): Projection | undefined {
  requireCompiledSource(compilation);
  requireScope(scope);
  const { model, domain, branch, selection } = scope;
  if (
    model !== compilation.model ||
    domain !== compilation.scope.domain ||
    branch.kind !== "true"
  )
    return;
  const { groups } = model.ledger;
  const width = model.space.coordinates.length;
  admit(() => budget.charge({ work: groups.length + width }));
  const count = groups.reduce(
    (total, { formula }) => total + arity(formula),
    arity(selection),
  );
  const slots = 1 + 3 * width + count * (2 * width + 9);
  admit(() => budget.charge({ work: slots }));
  const lease = admit(() => budget.allocate(slots));
  try {
    const rows = compileProjection(compilation, selection);
    return liveProjection(lease.hold(rows), () => lease.release());
  } catch {
    lease.release();
    return undefined;
  }
}

const arity = (formula: Formula) =>
  formula.kind === "and" ? formula.children.length : 1;

/** Existing legacy proposal fallback remains available when this view cannot be issued. */
export const borrowStatedSource =
  (compilation: CompiledSource, scope: Scope, budget: Budget) =>
  (): ProjectionAttempt => {
    try {
      return projectStatedSource(compilation, scope, budget);
    } catch {
      return "unresolved";
    }
  };

function compileProjection(
  compilation: CompiledSource,
  selection: Formula,
): SourceItem[] {
  const positions = compilation.measurement.nodes.flatMap(
    ({ id }) =>
      [
        [id, "x"],
        [id, "y"],
      ] as const,
  );
  const rows: SourceItem[] = [];
  for (const { formula } of compilation.model.ledger.groups)
    projectFormula(formula, "required", positions, rows);
  projectFormula(selection, "preferred", positions, rows);
  return rows;
}
