import type { SourceMap } from "../schema.js";
import type { LabelMeasurer, LayoutGraph } from "./types.js";
import type { LayoutProblem, AttemptCounter } from "./problem.js";
import { layoutGraph } from "./graph.js";
import { deriveIntent } from "./intent.js";
import { statedHints } from "./hints.js";

/** A graph may be routed directly after placement. Keep its attachment
 * source local, outside the problem sent to the engine. */
export const attachmentSources = new WeakMap<LayoutGraph["nodes"], SourceMap>();

export function buildProblem(
  map: SourceMap,
  measure: LabelMeasurer,
  intent = true,
): LayoutProblem {
  const graph = layoutGraph(map, measure);
  attachmentSources.set(graph.nodes, map);
  const direction = map.direction ?? "down";
  return {
    nodes: graph.nodes,
    edges: graph.edges,
    groups: graph.lanes,
    constraints: [
      { kind: "direction", strength: "preferred", direction },
      ...(graph.lanes.length
        ? [
            {
              kind: "lanes" as const,
              strength: "required" as const,
              direction,
              lanes: graph.lanes.map((l) => l.id),
            },
          ]
        : []),
      ...(intent ? deriveIntent(map) : []),
      ...statedHints(map).map((hint) => {
        if (hint.kind !== "pin") return hint;
        const { at, ...constraint } = hint;
        return { ...constraint, position: at };
      }),
    ],
  };
}
/** Bridge to the established graph contract without changing its measurements. */
export function problemGraph(
  problem: LayoutProblem,
): LayoutGraph & AttemptCounter {
  const direction = problem.constraints.find((c) => c.kind === "direction");
  return {
    // Graph copies keep the charge for channel routing. The engine receives
    // only the serialised problem, without this function.
    ...(problem.attempt && { attempt: problem.attempt }),
    direction: direction?.direction ?? "down",
    nodes: problem.nodes,
    edges: problem.edges,
    lanes: problem.groups,
  };
}

/** Copy nodes into preferred scenario order; unlisted nodes retain their order. */
export function orderedGraph(problem: LayoutProblem): LayoutGraph {
  const graph = problemGraph(problem);
  const order = problem.constraints.find((c) => c.kind === "order");
  if (order) {
    const rank = new Map(order.nodes.map((id, i) => [id, i]));
    graph.nodes = [...graph.nodes].sort(
      (a, b) =>
        (rank.get(a.id) ?? order.nodes.length) -
        (rank.get(b.id) ?? order.nodes.length),
    );
  }
  return graph;
}

export function measuredSourceProblem(
  map: SourceMap,
  measurer: import("./ports.js").Measurer,
  intent: boolean | undefined,
): LayoutProblem {
  return buildProblem(map, measurer.measure.bind(measurer), intent);
}
