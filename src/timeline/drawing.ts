import type { ResolvedMap } from "../schema.js";
import { compareContent } from "../schema/same-content.js";
import { retargetFlow } from "../model/retarget-flow.js";
import type { FlowPlan } from "../model/flow.js";
import { measurePath } from "./measure.js";

export function pathMeasures(map: ResolvedMap) {
  const paths = new Map<string, ReturnType<typeof measurePath>>();
  return (edge: string) => {
    const path = map.edges[edge].path;
    let measure = paths.get(path);
    if (!measure) {
      measure = measurePath(path);
      paths.set(path, measure);
    }
    return measure;
  };
}

export function drawings(
  map: ResolvedMap,
  plan: FlowPlan,
  scenario: number,
  path: ReturnType<typeof pathMeasures>,
) {
  const cache = new WeakMap([[map, { plan, path }]]);
  return (drawn: ResolvedMap) => {
    const cached = cache.get(drawn);
    if (cached) return cached;
    const errors: string[] = [];
    compareContent(map, drawn, "", errors);
    if (errors.length)
      throw new Error(
        `Timeline of "${map.id}" cannot draw map "${drawn.id}": ${errors[0]}`,
      );
    const drawing = {
      plan: retargetFlow(plan, drawn, scenario),
      path: pathMeasures(drawn),
    };
    cache.set(drawn, drawing);
    return drawing;
  };
}
