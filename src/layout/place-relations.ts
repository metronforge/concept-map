import type { SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import { isStatedRelation } from "./problem.js";
import { ticksNearest, ticksUp, units } from "./relations/space.js";
import type { Measurer } from "./ports.js";
import type { PlacementOutcome } from "./outcomes.js";
import type { LayoutResult, UnsupportedHint } from "./types.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { createRouteInspector } from "./inspect-routes.js";
import { problemGraph } from "./build-problem.js";
import { routeAligned } from "./same-rank.js";
import { lanesOf, grownLanes } from "./relation-lanes.js";
import type { RelationHint } from "./relation-selection.js";
import { selectRelations } from "./relation-selection.js";
import type { StatedInput } from "./relations/stated-solve.js";
import { StatedRelationsError } from "./stated-errors.js";

type Box = [number, number, number, number];
type Placed = Extract<PlacementOutcome, { kind: "placed" }>;

function statedInput(
  source: SourceMap,
  problem: LayoutProblem,
  outcome: Placed,
): StatedInput {
  const direction = source.direction ?? "down";
  return {
    // The exact solver and the emitted drawing must use the same boxes.
    // Keep authored pins exact; only engine geometry is normalized here.
    boxes: Object.fromEntries(
      Object.entries(outcome.result.nodes).map(([id, [x, y, w, h]]) => [
        id,
        [
          units(ticksNearest(x)),
          units(ticksNearest(y)),
          units(ticksUp(w)),
          units(ticksUp(h)),
        ] as Box,
      ]),
    ),
    direction,
    lanes: lanesOf(problem, outcome.result, direction === "right" ? 0 : 1),
    pins: problem.constraints.flatMap((c) =>
      c.kind === "pin" && c.strength === "required"
        ? [{ node: c.node, at: c.position, path: c.path ?? "pin" }]
        : [],
    ),
    sameRank: [],
    rankGap: 64,
    crossGap: 32,
  };
}

type Route = (boxes: Record<string, Box>) => {
  result: LayoutResult;
  conflicts: readonly string[];
};

/** Reroute the arrows of moved boxes from the drawing before this stage. */
function router(
  source: SourceMap,
  problem: LayoutProblem,
  input: StatedInput,
  { result }: Placed,
  measurer: Measurer,
  refinement?: RouteRefinement,
): Route {
  const graph = problemGraph(problem);
  const along = input.direction === "right" ? 0 : 1;
  const inspect = createRouteInspector(
    source,
    graph,
    result,
    measurer,
    refinement,
  );
  return (boxes) => {
    const moved = Object.keys(boxes).some((id) =>
      boxes[id].some((v, i) => v !== result.nodes[id][i]),
    );
    if (!moved) return { result, conflicts: [] };
    return routeAligned(
      graph,
      result,
      boxes,
      grownLanes(result, input.lanes, boxes, along),
      [...problem.constraints],
      inspect,
    );
  };
}

/** Place stated relations after the engine and the other hint stages, then
 * reroute the arrows of moved boxes. If arrows cannot be routed, preferred
 * relations are dropped in reverse source order until a set routes. */
export function placeRelations(
  source: SourceMap,
  problem: LayoutProblem,
  outcome: Placed,
  measurer: Measurer,
  refinement?: RouteRefinement,
): Placed {
  const dropped = new Set((outcome.dropped ?? []).map((h) => h.path));
  const hints = problem.constraints.flatMap<RelationHint>((c) => {
    if (c.origin !== "stated" || c.path === undefined) return [];
    if (c.kind === "sameRank" && !dropped.has(c.path))
      return [{ ...c, nodes: [...c.nodes], origin: "stated", path: c.path }];
    return isStatedRelation(c)
      ? [{ ...c, origin: "stated", path: c.path }]
      : [];
  });
  const input = statedInput(source, problem, outcome);
  const route = router(source, problem, input, outcome, measurer, refinement);
  const chosen = routeRelations(input, hints, route);
  return mergeDropped(outcome, chosen.result, chosen.unsupported);
}

/** Retry only accepted hints; preserve earlier placement diagnostics. Each
 * failed attempt drops at least one preference, so retries are bounded. */
function routeRelations(
  input: StatedInput,
  hints: RelationHint[],
  route: Route,
) {
  let selection = selectRelations(input, hints);
  const unsupported = selection.unsupported;
  for (;;) {
    const chosen = route(selection.boxes);
    if (!chosen.conflicts.length) return { result: chosen.result, unsupported };
    // Selection puts required hints first, then preferences in source order.
    const { accepted } = selection;
    const hint = accepted.at(-1);
    if (hint?.strength !== "preferred")
      throw new StatedRelationsError({
        status: "routing",
        paths: accepted.map((h) => h.path),
        message: `arrows could not be routed: ${chosen.conflicts}`,
      });
    unsupported.push({
      ...hint,
      reason: "unsupported",
      message: "arrows could not be routed",
      conflicts: chosen.conflicts,
    });
    selection = selectRelations(input, accepted.slice(0, -1));
    unsupported.push(...selection.unsupported);
  }
}

function mergeDropped(
  outcome: Placed,
  result: LayoutResult,
  unsupported: UnsupportedHint[],
): Placed {
  return {
    ...outcome,
    result,
    dropped: [...(outcome.dropped ?? []), ...unsupported],
  };
}
