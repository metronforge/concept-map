import type { ResolvedMap, SourceMap } from "../../schema.js";
import type { LayoutReport } from "./quality.js";

/** Follow the author's step order, counting repeated plays only once per step. */
export function backgroundArrows(source: SourceMap | ResolvedMap) {
  const hints: LayoutReport["backgroundArrows"] = [];
  for (const scenario of source.scenarios) {
    for (const step of scenario.steps) {
      if (!step.current.length) continue;
      const current = new Set(step.current);
      for (const edge of new Set(step.edges)) {
        const { from, to } = source.edges[edge];
        if (!current.has(from) && !current.has(to))
          hints.push({ scenario: scenario.id, step: step.id, edge });
      }
    }
  }
  return hints;
}
