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
import type { StatedInput, StatedOutcome } from "./relations/stated-solve.js";
import { StatedRelationsError } from "./errors.js";

type Box = [number, number, number, number];
type Placed = Extract<PlacementOutcome, { kind: "placed" }>;

function lanesOf(
  problem: LayoutProblem,
  result: LayoutResult,
  cross: 0 | 1,
): StatedInput["lanes"] {
  return problem.groups
    .map((lane) => {
      const nodes = problem.nodes
        .filter((n) => n.lane === lane.id)
        .map((n) => n.id);
      const box = result.lanes[lane.id];
      const starts = nodes.map((id) => result.nodes[id][cross]);
      const ends = nodes.map(
        (id) => result.nodes[id][cross] + result.nodes[id][cross + 2],
      );
      return {
        id: lane.id,
        nodes,
        start: box[cross],
        lead: nodes.length ? Math.max(0, Math.min(...starts) - box[cross]) : 0,
        trail: nodes.length
          ? Math.max(0, box[cross] + box[cross + 2] - Math.max(...ends))
          : 0,
      };
    })
    .sort((a, b) => a.start - b.start);
}

/** Lanes only grow: across to hold their members, along to a common extent. */
function grownLanes(
  result: LayoutResult,
  lanes: StatedInput["lanes"],
  boxes: Record<string, Box>,
  cross: 0 | 1,
): LayoutResult["lanes"] {
  const rank = 1 - cross;
  const all = Object.values(boxes);
  const next: LayoutResult["lanes"] = {};
  const original = Object.values(result.lanes);
  if (!original.length) return next;
  const padStart = Math.min(...original.map((b) => b[rank]));
  const nodeStart = Math.min(...all.map((b) => b[rank]));
  const nodeEnd = Math.max(...all.map((b) => b[rank] + b[rank + 2]));
  const origStart = Math.min(...original.map((b) => b[rank]));
  const origEnd = Math.max(...original.map((b) => b[rank] + b[rank + 2]));
  const before = Math.min(...Object.values(result.nodes).map((b) => b[rank]));
  const after = Math.max(
    ...Object.values(result.nodes).map((b) => b[rank] + b[rank + 2]),
  );
  const rankStart = Math.min(origStart, nodeStart - (before - origStart));
  const rankEnd = Math.max(origEnd, nodeEnd + (origEnd - after));
  for (const lane of lanes) {
    const box = [...result.lanes[lane.id]] as Box;
    if (lane.nodes.length) {
      const start = Math.min(...lane.nodes.map((id) => boxes[id][cross]));
      const end = Math.max(
        ...lane.nodes.map((id) => boxes[id][cross] + boxes[id][cross + 2]),
      );
      const from = Math.min(box[cross], start - lane.lead);
      const to = Math.max(box[cross] + box[cross + 2], end + lane.trail);
      box[cross] = from;
      box[cross + 2] = to - from;
    }
    box[rank] = rankStart;
    box[rank + 2] = rankEnd - rankStart;
    next[lane.id] = box;
  }
  return next;
}

const describe = (outcome: Exclude<StatedOutcome, { status: "placed" }>) =>
  outcome.status === "contradiction"
    ? `Stated relations contradict each other on ${outcome.certificate.axis}: ${outcome.paths.join(", ")}`
    : outcome.status === "branch"
      ? `Stated relations conflict with the engine's order on ${outcome.axis}: ${outcome.paths.join(", ")}`
      : `Stated relations were not placed on ${outcome.axis}: ${outcome.reason}`;

/** Place stated relations after the engine and earlier hint stages. Required
 * relations first; preferred relations follow source order, each accepted
 * whole or dropped with its reason. */
export function placeRelations(
  source: SourceMap,
  problem: LayoutProblem,
  outcome: Placed,
  measurer: Measurer,
  refinement?: RouteRefinement,
): Placed {
  const direction = source.direction ?? "down";
  const cross = direction === "right" ? 1 : 0;
  const result = outcome.result;
  const dropped = new Set((outcome.dropped ?? []).map((h) => h.path));
  const hints = problem.constraints.filter(
    (c): c is StatedRelation =>
      isStatedRelation(c) && c.origin === "stated" && c.path !== undefined,
  );
  const input: StatedInput = {
    boxes: result.nodes as Record<string, Box>,
    direction,
    lanes: lanesOf(problem, result, cross),
    pins: problem.constraints.flatMap((c) =>
      c.kind === "pin" && c.strength === "required"
        ? [{ node: c.node, at: c.position, path: c.path ?? "pin" }]
        : [],
    ),
    sameRank: problem.constraints.flatMap((c) =>
      c.kind === "sameRank" &&
      c.origin === "stated" &&
      c.path !== undefined &&
      !dropped.has(c.path)
        ? [{ nodes: c.nodes, path: c.path }]
        : [],
    ),
    rankGap: 64,
    crossGap: 32,
  };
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
  const moved = Object.keys(boxes).some((id) =>
    boxes[id].some((v, i) => v !== result.nodes[id][i]),
  );
  if (!moved) return mergeDropped(outcome, result, unsupported);
  const graph = problemGraph(problem);
  const lanes = grownLanes(result, input.lanes, boxes, cross);
  const chosen = routeAligned(
    graph,
    result,
    boxes,
    lanes,
    problem.constraints.filter((c) => c.kind === "pin"),
    createRouteInspector(source, graph, result, measurer, refinement),
  );
  if (chosen.conflicts.length) {
    if (accepted.some((h) => h.strength === "required"))
      throw new StatedRelationsError({
        status: "routing",
        paths: accepted.map((h) => h.path),
        message: `Cannot route arrows ${chosen.conflicts.join(", ")} after placing stated relations`,
      });
    return mergeDropped(
      outcome,
      result,
      hints
        .filter((h) => h.strength === "preferred")
        .map((h) => ({ ...h, reason: "unsupported" as const, conflicts: [] })),
    );
  }
  return mergeDropped(outcome, chosen.result, unsupported);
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
