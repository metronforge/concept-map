/** One point of an axis model: its L1 targets and the solver mode. */
import { ticksNearest } from "../math/space.js";
import type { Target } from "../math/placement-state.js";
import { placeInState, type MixedPlacement } from "../math/state-place.js";
import { placeByFlow } from "../math/flow-place.js";
import { normalizeRelations } from "../math/normalize.js";
import { mixedInput } from "../math/mixed-input.js";
import { axisIndex } from "./stated-types.js";
import type { AxisModel } from "./stated-model.js";
import type { AxisSearch } from "./stated-relax.js";

/** Engine leading edges as L1 targets. Subjects, the boxes a hint places
 * relative to others, cost far less to move than the other boxes: a hint
 * moves its own boxes before it moves anyone else's. */
/** How much more a box outside every hint costs to move than a subject. */
const FOREIGN_WEIGHT = 16n;

export function targets(search: AxisSearch): Target[] {
  const { boxes, axis } = search.options;
  const i = axisIndex(axis);
  const subjects = new Set(search.subjects);
  return Object.keys(boxes).map((id) => ({
    coordinate: id,
    target: BigInt(ticksNearest(boxes[id]![i]!)),
    weight: subjects.has(id) ? 1n : FOREIGN_WEIGHT,
  }));
}

/** Flow mode when every row is a difference bound (ADR 0035): the optimum
 * is whole ticks. Otherwise, or when flow cannot certify a point, the
 * general path of the placement state, which also explains contradictions. */
export function placeModel(
  search: AxisSearch,
  model: AxisModel,
  steady: ReadonlySet<string>,
): MixedPlacement | null {
  if (!model.rows.length) {
    const point = placeByFlow(
      normalizeRelations(model.system),
      targets(search),
    );
    if (point) return { status: "feasible", point };
  }
  const { graph, rows } = mixedInput(model.system, model.rows);
  return placeInState(
    graph,
    rows,
    targets(search),
    steady,
    search.options.input.maxNodes ?? 2_000,
  );
}
