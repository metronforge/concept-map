/** One point of an axis model: its L1 targets and the solver mode. */
import { ticksNearest } from "../math/space.js";
import type { Target } from "../math/placement-state.js";
import { placeInState, type MixedPlacement } from "../math/state-place.js";
import { placeByFlow } from "../math/flow-place.js";
import { cycleWitness } from "../math/cycle-witness.js";
import { normalizeRelations } from "../math/normalize.js";
import { mixedInput } from "../math/mixed-input.js";
import { axisIndex } from "./stated-types.js";
import type { AxisModel } from "./stated-model.js";
import type { AxisSearch } from "./stated-relax.js";

/** Engine leading edges as L1 targets, the last level of the objective.
 * Subjects, the boxes a hint places relative to others, cost far less to move
 * than the other boxes: a hint moves its own boxes before it moves anyone
 * else's. */
/** How much more a box outside every hint costs to move than a subject. */
const FOREIGN_WEIGHT = 16n;

export function targets(search: AxisSearch): Target[] {
  const { boxes, axis } = search.options;
  const i = axisIndex(axis);
  const subjects = new Set(search.subjects);
  const engine = Object.keys(boxes).map((id) => ({
    coordinate: id,
    target: BigInt(ticksNearest(boxes[id]![i]!)),
    weight: subjects.has(id) ? 1n : FOREIGN_WEIGHT,
  }));
  return [...engine, ...pinTargets(search, engine)];
}

/** Preferred pins, the sketch level, above closeness to the engine drawing.
 * Moving any set of boxes by one tick changes the engine level by at most the
 * sum of its weights, so one more than that sum makes every tick towards the
 * pins worth more than the whole engine level. On difference rows (flow mode)
 * one-tick moves of box sets reach the optimum, so the order is exact there;
 * with three-coordinate rows the weight is the same, without that proof. */
function pinTargets(search: AxisSearch, engine: readonly Target[]): Target[] {
  const { boxes, axis, input } = search.options;
  const i = axisIndex(axis);
  const weight = engine.reduce((sum, t) => sum + t.weight, 1n);
  return (input.preferredPins ?? []).flatMap(({ node, at }) =>
    boxes[node]
      ? [
          {
            coordinate: node,
            target: BigInt(ticksNearest(at[i]! - boxes[node]![i + 2]! / 2)),
            weight,
          },
        ]
      : [],
  );
}

/** Difference bounds admit a whole-tick flow optimum or a positive cycle.
 * If neither checks, use the same general path as for mixed rows. */
export function placeModel(
  search: AxisSearch,
  model: AxisModel,
  steady: ReadonlySet<string>,
): MixedPlacement | null {
  if (!model.rows.length) {
    const graph = normalizeRelations(model.system);
    const point = placeByFlow(graph, targets(search));
    if (point) return { status: "feasible", point };
    const proof = cycleWitness(graph);
    if (proof) return { status: "contradictory", proof };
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
