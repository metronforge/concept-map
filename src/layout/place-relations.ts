import type { SourceMap } from "../schema.js";
import type { LayoutProblem, StatedRelation } from "./problem.js";
import { isStatedRelation } from "./problem.js";
import type { Measurer } from "./ports.js";
import type { PlacementOutcome } from "./outcomes.js";
import type { LayoutResult, UnsupportedHint } from "./types.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { createRouteInspector } from "./inspect-routes.js";
import { problemGraph } from "./build-problem.js";
import { routeAligned } from "./same-rank.js";
import { placeStated } from "./relations/stated-solve.js";
import { lanesOf, grownLanes } from "./relation-lanes.js";
import type { StatedInput, StatedOutcome } from "./relations/stated-solve.js";
import { StatedRelationsError } from "./stated-errors.js";

type Box = [number, number, number, number];
type Placed = Extract<PlacementOutcome, { kind: "placed" }>;

const describe = (outcome: Exclude<StatedOutcome, { status: "placed" }>) =>
  outcome.status === "contradiction"
    ? `Stated relations contradict each other on ${outcome.certificate.axis}: ${outcome.paths.join(", ")}`
    : outcome.status === "branch"
      ? `Stated relations conflict with the engine's order on ${outcome.axis}: ${outcome.paths.join(", ")}`
      : `Stated relations were not placed on ${outcome.axis}: ${outcome.reason}`;

function statedInput(
  source: SourceMap,
  problem: LayoutProblem,
  outcome: Placed,
): StatedInput {
  const direction = source.direction ?? "down";
  const dropped = new Set((outcome.dropped ?? []).map((h) => h.path));
  return {
    boxes: outcome.result.nodes as Record<string, Box>,
    direction,
    lanes: lanesOf(problem, outcome.result, direction === "right" ? 1 : 0),
    pins: problem.constraints.flatMap((c) =>
      c.kind === "pin" && c.strength === "required"
        ? [{ node: c.node, at: c.position, path: c.path ?? "pin" }]
        : [],
    ),
    sameRank: problem.constraints.flatMap((c) =>
      c.kind === "sameRank" && c.path !== undefined && !dropped.has(c.path)
        ? [{ nodes: c.nodes, path: c.path }]
        : [],
    ),
    rankGap: 64,
    crossGap: 32,
  };
}

/** Required relations first; preferred ones follow source order, each
 * accepted whole or dropped with its reason. */
function selectRelations(input: StatedInput, hints: StatedRelation[]) {
  const accepted = hints.filter((h) => h.strength === "required");
  let placed = placeStated(input, accepted);
  if (placed.status !== "placed")
    throw new StatedRelationsError({
      status: placed.status,
      paths: "paths" in placed ? placed.paths : [],
      certificate:
        placed.status === "contradiction" ? placed.certificate : undefined,
      message: describe(placed),
    });
  const unsupported: UnsupportedHint[] = [];
  for (const hint of hints) {
    if (hint.strength !== "preferred") continue;
    const candidate = placeStated(input, [...accepted, hint]);
    if (candidate.status === "placed") {
      accepted.push(hint);
      placed = candidate;
    } else
      unsupported.push({
        ...hint,
        reason:
          candidate.status === "contradiction" ? "contradiction" : "undecided",
        conflicts: candidate.status === "undecided" ? [] : candidate.paths,
      });
  }
  const boxes: Record<string, Box> = Object.fromEntries(
    Object.entries(placed.boxes).map(([id, b]) => [id, [...b] as Box]),
  );
  return { accepted, unsupported, boxes };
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
  const cross = input.direction === "right" ? 1 : 0;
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
      grownLanes(result, input.lanes, boxes, cross),
      problem.constraints.filter((c) => c.kind === "pin"),
      inspect,
    );
  };
}

/** Place stated relations after the engine and the other hint stages, then
 * reroute the arrows of moved boxes. If arrows cannot be routed, preferred
 * relations are dropped and the required ones are routed alone. */
export function placeRelations(
  source: SourceMap,
  problem: LayoutProblem,
  outcome: Placed,
  measurer: Measurer,
  refinement?: RouteRefinement,
): Placed {
  const hints = problem.constraints.filter(
    (c): c is StatedRelation =>
      isStatedRelation(c) && c.origin === "stated" && c.path !== undefined,
  );
  const input = statedInput(source, problem, outcome);
  const route = router(source, problem, input, outcome, measurer, refinement);
  const { accepted, unsupported, boxes } = selectRelations(input, hints);
  const chosen = route(boxes);
  if (!chosen.conflicts.length)
    return mergeDropped(outcome, chosen.result, unsupported);
  const required = accepted.filter((h) => h.strength === "required");
  const preferred = hints
    .filter((h) => h.strength === "preferred")
    .map((h): UnsupportedHint => ({
      ...h,
      reason: "unsupported",
      conflicts: [],
    }));
  const fallback = route(selectRelations(input, required).boxes);
  if (!fallback.conflicts.length)
    return mergeDropped(outcome, fallback.result, preferred);
  throw new StatedRelationsError({
    status: "routing",
    paths: required.map((h) => h.path),
    message: `Cannot route arrows ${fallback.conflicts.join(", ")} after placing stated relations`,
  });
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
