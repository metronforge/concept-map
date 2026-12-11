import { exactTicks, ticksNearest, units } from "../math/space.js";
import type { Rational } from "../math/rational.js";
import type { Target } from "../math/placement-state.js";
import { placeInState } from "../math/state-place.js";
import { freeNextSubject, relax, type AxisSearch } from "./stated-relax.js";
export type { AxisSearch } from "./stated-relax.js";
import { axisIndex, triedPreferences } from "./stated-types.js";
import { mixedInput } from "../math/mixed-input.js";
import type { MixedPlacement } from "../math/state-place.js";
import { axisModel, ORIGIN } from "./stated-model.js";
import type { AxisModel, ModelOptions } from "./stated-model.js";
import { supportOf, deferChoices } from "./stated-support.js";
import type { StatedInput, StatedOutcome } from "./stated-types.js";
import { sourceFailure } from "./stated-source-failure.js";
import { branchFailure, requiredPlacement } from "./stated-branch.js";
import type { StatedRelation } from "../problem.js";

type Failure = Exclude<StatedOutcome, { status: "placed" }>;
type AxisOutcome =
  { status: "placed"; positions: Map<string, number> } | Failure;
type Contradictory = Exclude<MixedPlacement, { status: "feasible" }>;
/** The source rows alone (or a selection of them), nearest the engine
 * drawing: used to classify a refusal, never to place. */
const solve = (search: AxisSearch, model: AxisModel): MixedPlacement | null => {
  const { graph, rows } = mixedInput(model.system, model.rows);
  return placeInState(
    graph,
    rows,
    targets(search),
    new Set(),
    search.options.input.maxNodes ?? 2_000,
  );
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

/** A trial that includes preferences fails on the selection itself when the
 * source rows of the required hints and the tried preferences contradict
 * each other in the placement state (ADR 0034). */
function selectionFailure(search: AxisSearch): Failure | undefined {
  const { input, axis } = search.options;
  const preferred = triedPreferences(input, search.accepted);
  if (!input.sourceExclusion || !preferred.length) return;
  // The engine-free model is a cheap first test; the explanation comes from
  // the source rows.
  const model = axisModel({
    ...search.options,
    engine: false,
    authoredSelection: true,
  });
  if (typeof model === "string") return;
  const result = solve(search, model);
  if (!result || result.status === "feasible") return;
  const paths = input.sourceExclusion(preferred);
  if (paths === undefined) return;
  return {
    status: "branch",
    axis,
    paths: [...paths],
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
  const exact = solve(search, pure);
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
    );
  return sourceFailure(search.options, search.accepted, pure, exact);
}

/** Engine leading edges as L1 targets. Subjects, the boxes a hint places
 * relative to others, cost far less to move than the other boxes: a hint
 * moves its own boxes before it moves anyone else's. */
/** How much more a box outside every hint costs to move than a subject. */
const FOREIGN_WEIGHT = 16n;

function targets(search: AxisSearch): Target[] {
  const { boxes, axis } = search.options;
  const i = axisIndex(axis);
  const subjects = new Set(search.subjects);
  return Object.keys(boxes).map((id) => ({
    coordinate: id,
    target: BigInt(ticksNearest(boxes[id]![i]!)),
    weight: subjects.has(id) ? 1n : FOREIGN_WEIGHT,
  }));
}

/** Every box at its solved grid position: the rows were solved for grid
 * coordinates, so an off-grid engine coordinate would not satisfy them. */
function moved(
  search: AxisSearch,
  point: readonly Rational[],
  model: AxisModel,
) {
  const { boxes, axis } = search.options;
  const i = axisIndex(axis);
  const result = new Map<string, number>();
  model.system.variables.forEach(({ id }, k) => {
    if (id === ORIGIN || !boxes[id]) return;
    const { numerator, denominator } = point[k]!;
    const at = units(Number(numerator) / Number(denominator));
    if (at !== boxes[id]![i]) result.set(id, at);
  });
  return result;
}

/** Boxes no hint places keep their engine coordinates until a minimal
 * contradiction names their anchor; subjects are released first. Released
 * boxes are pulled towards the engine drawing in the placement state, which
 * replaces the trial of offsets (ADR 0032). An engine separation the rows
 * contradict is reversed first; the first axis may then leave it to the
 * other. Anything else is classified. */
/** A required pin whose leading edge is off the 1/64 grid cannot be drawn
 * by the source alone: a grid obstruction of the map. */
function offGridPin({ options: { axis, input, boxes } }: AxisSearch) {
  const i = axisIndex(axis);
  return input.pins.find(
    (pin) =>
      exactTicks(pin.at[i]! - boxes[pin.node]![i + 2]! / 2) === undefined,
  )?.path;
}

export function solveAxis(search: AxisSearch): AxisOutcome {
  const { axis, input, boxes } = search.options;
  // A grid conflict alone never moves the boxes no hint places while a
  // preference is on trial: a preference is dropped rather than moving them.
  const steady = new Set(
    search.accepted.some(({ strength }) => strength === "preferred")
      ? Object.keys(boxes).filter((id) => !search.subjects.includes(id))
      : [],
  );
  const off = offGridPin(search);
  if (off) return { status: "grid", axis, paths: [off] };
  for (;;) {
    const model = axisModel(search.options);
    if (typeof model === "string")
      return { status: "undecided", axis, reason: model };
    const { graph, rows } = mixedInput(model.system, model.rows);
    const result = placeInState(
      graph,
      rows,
      targets(search),
      steady,
      input.maxNodes ?? 2_000,
    );
    if (!result) {
      if (freeNextSubject(search)) continue;
      return {
        status: "undecided",
        axis,
        reason: "no checked grid placement found",
      };
    }
    if (result.status === "feasible") {
      const positions = moved(search, result.point, model);
      return { status: "placed", positions };
    }
    if (!relax(search, model, result)) return classify(search, model, result);
  }
}
