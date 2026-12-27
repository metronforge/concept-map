import type { ResolvedMap } from "@metronforge/concept-map";
import { planFlow } from "../model/flow.js";
import type { Timeline } from "../model/moment.js";
import { drawings, pathMeasures } from "./drawing.js";
import { scenarioIndex, type TimelineOptions } from "./options.js";
import { sample } from "./sample.js";
import { schedule } from "./schedule.js";

export type { Moment, Timeline } from "../model/moment.js";
export type { TimelineOptions } from "./options.js";

/** A millisecond clock track for one scenario of a resolved map.
 * @experimental
 */
export function timeline(
  map: ResolvedMap,
  options: TimelineOptions = {},
): Timeline {
  const scenario = scenarioIndex(map, options.scenario);
  const view = options.view ?? "step";
  const ids = map.scenarios[scenario].steps.map(({ id }) => id);
  const path = pathMeasures(map);
  const plan = planFlow(map, scenario, { length: (edge) => path(edge).length });
  const timing = schedule(plan, ids, { ...options, view });
  const drawing = drawings(map, plan, scenario, path);
  return {
    scenario,
    view,
    duration: timing.duration,
    steps: timing.steps,
    at(time, drawn = map) {
      return sample(map, drawing(drawn), timing, scenario, view, time);
    },
  };
}
