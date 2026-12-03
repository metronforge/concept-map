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

/** Place stated relations after the engine and the other hint stages, then
 * reroute the arrows of moved boxes. */
export function placeRelations(
  source: SourceMap,
  problem: LayoutProblem,
  outcome: Placed,
  measurer: Measurer,
  refinement?: RouteRefinement,
): Placed {
  const result = outcome.result;
  const hints = problem.constraints.filter(
    (c): c is StatedRelation =>
      isStatedRelation(c) && c.origin === "stated" && c.path !== undefined,
  );
  const input = statedInput(source, problem, outcome);
  const { accepted, unsupported, boxes } = selectRelations(input, hints);
  const moved = Object.keys(boxes).some((id) =>
    boxes[id].some((v, i) => v !== result.nodes[id][i]),
  );
  if (!moved) return mergeDropped(outcome, result, unsupported);
  const graph = problemGraph(problem);
  const cross = input.direction === "right" ? 1 : 0;
  const chosen = routeAligned(
    graph,
    result,
    boxes,
    grownLanes(result, input.lanes, boxes, cross),
    problem.constraints.filter((c) => c.kind === "pin"),
    createRouteInspector(source, graph, result, measurer, refinement),
  );
  return routed(outcome, chosen, accepted, hints, unsupported);
}

/** Arrows that cannot be routed fail required relations; preferred ones are
 * then all dropped and the drawing before this stage is kept. */
function routed(
  outcome: Placed,
  chosen: { result: LayoutResult; conflicts: readonly string[] },
  accepted: readonly StatedRelation[],
  hints: readonly StatedRelation[],
  unsupported: UnsupportedHint[],
): Placed {
  if (!chosen.conflicts.length)
    return mergeDropped(outcome, chosen.result, unsupported);
  if (accepted.some((h) => h.strength === "required"))
    throw new StatedRelationsError({
      status: "routing",
      paths: accepted.map((h) => h.path),
      message: `Cannot route arrows ${chosen.conflicts.join(", ")} after placing stated relations`,
    });
  const preferred = hints.filter((h) => h.strength === "preferred");
  return mergeDropped(
    outcome,
    outcome.result,
    preferred.map((h) => ({ ...h, reason: "unsupported", conflicts: [] })),
  );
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
