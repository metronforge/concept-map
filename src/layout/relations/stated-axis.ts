import { units } from "./space.js";
import { mixedInput } from "./mixed-input.js";
import { placeMixed, type MixedPlacement } from "./mixed-place.js";
import { axisModel, ORIGIN } from "./stated-model.js";
import type { AxisModel, ModelOptions } from "./stated-model.js";
import { supportOf, deferChoices } from "./stated-support.js";
import type { StatedInput, StatedOutcome } from "./stated-types.js";
import { sourceFailure } from "./stated-source-failure.js";
import {
  branchFailure,
  requiredPlacement,
  verifiedBranch,
} from "./stated-branch.js";
import type { StatedRelation } from "../problem.js";

type Failure = Exclude<StatedOutcome, { status: "placed" }>;
type AxisOutcome =
  | { status: "placed"; positions: Map<string, number>; model?: AxisModel }
  | Failure;
type Contradictory = Exclude<MixedPlacement, { status: "feasible" }>;
export interface AxisSearch {
  accepted: readonly StatedRelation[];
  options: ModelOptions & { released: Set<string>; deferred: Set<string> };
  subjects: readonly string[];
  /** The first axis may leave separations to the second. */
  deferrable: boolean;
}

const solve = (input: StatedInput, model: AxisModel): MixedPlacement | null => {
  const { graph, rows } = mixedInput(model.system, model.rows);
  const { maxRows = 20_000, maxNodes = 2_000 } = input;
  return placeMixed(graph, rows, maxRows, maxNodes);
};

function positions(
  model: AxisModel,
  result: Extract<MixedPlacement, { status: "feasible" }>,
  released: ReadonlySet<string>,
): Map<string, number> {
  const point = result.point;
  const moved = new Map<string, number>();
  model.system.variables.forEach(({ id }, k) => {
    if (id === ORIGIN || !released.has(id)) return;
    const { numerator, denominator } = point[k];
    moved.set(id, units(Number(numerator) / Number(denominator)));
  });
  return moved;
}

function selectionFailure(search: AxisSearch): Failure | undefined {
  const { input, axis } = search.options;
  if (!input.verifySelectionExclusion) return;
  const model = axisModel({
    ...search.options,
    engine: false,
    authoredSelection: true,
  });
  if (typeof model === "string") return;
  const result = solve(input, model);
  if (!result || result.status === "feasible") return;
  if (!input.verifySelectionExclusion(axis, model, result.proof)) return;
  return {
    status: "branch",
    axis,
    paths: [...new Set(supportOf(model, result.proof).map(({ path }) => path))],
    preferenceConflict: true,
    selectionExcluded: true,
  };
}

/** Without conditional rows, a remaining contradiction belongs to the map. */
function classify(
  search: AxisSearch,
  model: AxisModel,
  result: Contradictory,
): Failure {
  const selected = selectionFailure(search);
  if (selected) return selected;
  const axis = search.options.axis;
  const pure = axisModel({ ...search.options, engine: false });
  if (typeof pure === "string")
    return { status: "undecided", axis, reason: pure };
  const exact = solve(search.options.input, pure);
  if (!exact)
    return {
      status: "undecided",
      axis,
      reason: "no checked source grid placement found",
    };
  if (exact.status === "feasible")
    return branchFailure(
      model,
      result,
      axis,
      positions(pure, exact, new Set(pure.system.variables.map((v) => v.id))),
      requiredPlacement(search.options.input, search.accepted),
      verifiedBranch(search.options.input, axis, model, result),
    );
  return sourceFailure(search.options, search.accepted, pure, exact);
}

/** Free what a certificate names: the subject anchor first, then (on the
 * first axis) separations the other axis can take over. */
function relax(
  search: AxisSearch,
  model: AxisModel,
  result: Contradictory,
): boolean {
  if (result.status === "gridContradictory") return freeNextSubject(search);
  const { released, deferred } = search.options;
  const priority = (id: string) => {
    const k = search.subjects.indexOf(id);
    return k < 0 ? search.subjects.length : k;
  };
  const support = supportOf(model, result.proof);
  const anchors = support
    .filter((r) => r.id.startsWith("engine:"))
    .map((r) => r.id.slice("engine:".length))
    .sort((a, b) => priority(a) - priority(b));
  if (anchors.length) {
    released.add(anchors[0]);
    return true;
  }
  return deferChoices(support, deferred, search.deferrable);
}

/** No certificate names a culprit: free the next subject, as a fraction
 * between fixed boxes may have a grid point once one of them moves. */
function freeNextSubject(search: AxisSearch): boolean {
  const { input, released } = search.options;
  const next = search.subjects.find(
    (id) => !released.has(id) && !input.pins.some((p) => p.node === id),
  );
  if (next === undefined) return false;
  released.add(next);
  return true;
}

// Offsets in ticks tried when holding a released box near its engine place.
const OFFSETS = [0].concat(
  ...Array.from({ length: 17 }, (_, k) => [2 ** k, -(2 ** k)]),
);

/** Hold each released box at the nearest tried offset from its engine
 * coordinate that keeps the axis feasible, so moved boxes stay close to the
 * engine drawing and the result does not depend on the solver's choice. */
function settle(search: AxisSearch) {
  const { input, released } = search.options;
  const offsets = new Map<string, number>();
  const order = [...released].sort(
    (a, b) => search.subjects.indexOf(b) - search.subjects.indexOf(a),
  );
  let last: { model: AxisModel; result: MixedPlacement } | null = null;
  for (const id of order)
    for (const d of OFFSETS) {
      offsets.set(id, d);
      const model = axisModel({ ...search.options, offsets });
      const result = typeof model === "string" ? null : solve(input, model);
      if (result && result.status === "feasible" && typeof model !== "string") {
        last = { model, result };
        break;
      }
      offsets.delete(id);
    }
  if (!last || last.result.status !== "feasible") return null;
  return {
    status: "placed" as const,
    positions: positions(last.model, last.result, released),
    model: last.model,
  };
}

export function solveAxis(search: AxisSearch): AxisOutcome {
  const { axis, input } = search.options;
  for (;;) {
    const model = axisModel(search.options);
    if (typeof model === "string")
      return { status: "undecided", axis, reason: model };
    const result = solve(input, model);
    if (!result) {
      if (freeNextSubject(search)) continue;
      return {
        status: "undecided",
        axis,
        reason: "no checked grid placement found",
      };
    }
    if (result.status === "feasible") {
      const placed: AxisOutcome = settle(search) ?? {
        status: "placed",
        positions: positions(model, result, search.options.released),
        model,
      };
      return input.acceptWinning
        ? placed
        : { status: "placed", positions: placed.positions };
    }
    if (!relax(search, model, result)) return classify(search, model, result);
  }
}
