import type { Constraint, LayoutProblem } from "./problem.js";
import type { LayoutGraph, LayoutResult } from "./types.js";
import { alignLayout } from "./relations/align-layout.js";
import { rerouteMovedEdges } from "./moved-routes.js";
import { routeMoved } from "./route/channel-moved.js";
import { selectRankHints } from "./rank-trial-selection.js";
import { chooseRoute } from "./route/choose-route.js";
import type {
  AlignmentCandidate,
  AlignmentOutcome,
  InspectRoutes,
  RankPreferenceChecks,
} from "./same-rank-outcome.js";

function identifiedConstraints(problem: LayoutProblem) {
  return problem.constraints.map((c, i) =>
    c.kind === "sameRank" || c.kind === "pin"
      ? { ...c, path: c.path ?? `constraints[${i}]` }
      : c,
  );
}

/** Internal entry for on-demand alignment. The caller supplies independent
 * route inspection after resolving and placing annotations. Boundary error
 * conversion and required geometry constraints remain the caller's job.
 */
export function alignSameRank(
  problem: LayoutProblem,
  graph: LayoutGraph,
  original: LayoutResult,
  rankGap: number,
  nodeGap: number,
  inspectRoutes: InspectRoutes,
  trial?: RankPreferenceChecks,
): AlignmentOutcome {
  const attempt = (accepted: Constraint[]): AlignmentCandidate => {
    const aligned = alignLayout(
      { ...problem, constraints: accepted },
      original,
      rankGap,
      nodeGap,
      trial?.bindObjective,
    );
    if (aligned.status === "contradictory")
      return failedAlignment(aligned, accepted);
    const { result, conflicts } = routeAligned(
      graph,
      original,
      aligned.nodes,
      aligned.lanes,
      accepted,
      inspectRoutes,
    );
    return inspectCandidate(result, accepted, conflicts, original);
  };
  return selectRankHints(
    identifiedConstraints(problem),
    attempt,
    trial && { trial, repair: baseRepair(trial, graph, inspectRoutes) },
  );
}

function failedAlignment(
  aligned: Extract<ReturnType<typeof alignLayout>, { status: "contradictory" }>,
  accepted: readonly Constraint[],
): AlignmentCandidate {
  const ids = [...new Set(aligned.cycle.map((source) => source.id))];
  return {
    ...aligned,
    hints: accepted.filter((c) => c.kind === "sameRank"),
    message: `Conflicting same-rank relations: ${ids.join(", ")}`,
  };
}

function baseRepair(
  trial: RankPreferenceChecks,
  graph: LayoutGraph,
  inspect: InspectRoutes,
) {
  return (base: LayoutResult, constraints: Constraint[]) => {
    const nodes = trial.project(base.nodes);
    const candidate =
      nodes === base.nodes
        ? { status: "determined" as const, result: base }
        : (() => {
            const routed = routeAligned(
              graph,
              base,
              nodes,
              base.lanes,
              constraints,
              inspect,
            );
            return inspectCandidate(
              routed.result,
              constraints,
              routed.conflicts,
              base,
            );
          })();
    if (candidate.status === "determined") trial.admitBase(candidate.result);
    return candidate;
  };
}

/** Reroute arrows of moved boxes; shared with stated-relation placement. */
export function routeAligned(
  graph: LayoutGraph,
  original: LayoutResult,
  nodes: LayoutResult["nodes"],
  lanes: LayoutResult["lanes"],
  constraints: Constraint[],
  inspect: InspectRoutes,
) {
  const stretch = () =>
    withLanes(rerouteMovedEdges(graph, original, nodes, constraints), lanes);
  const stretched = stretch();
  if (stretched === original) return { result: original, conflicts: [] };
  const pinned = new Set(
    constraints.flatMap((c) =>
      c.kind === "pin" && c.strength === "required" ? [c.node] : [],
    ),
  );
  const channel = routeMoved(
    graph,
    original,
    nodes,
    routeBounds(nodes),
    pinned,
  );
  const routed = channel ? withLanes(channel, lanes) : null;
  return chooseRoute(routed, () => stretched, inspect);
}

function routeBounds(nodes: LayoutResult["nodes"]): [number, number] {
  const boxes = Object.values(nodes);
  return [
    Math.max(...boxes.map((box) => box[0] + box[2])) + 20,
    Math.max(...boxes.map((box) => box[1] + box[3])) + 20,
  ];
}

function withLanes(result: LayoutResult, lanes: LayoutResult["lanes"]) {
  const changed = Object.entries(lanes).some(([id, box]) =>
    box.some((coordinate, axis) => coordinate !== result.lanes[id][axis]),
  );
  return changed ? { ...result, lanes } : result;
}

/** Attribute the attempted moves, including boxes blocking unrelated arrows.
 * This identifies contributing hints, not a minimal cause of route failure.
 */
function movedHintPaths(
  constraints: Constraint[],
  original: LayoutResult,
  result: LayoutResult,
): string[] {
  const moved = (id: string) =>
    result.nodes[id][0] !== original.nodes[id][0] ||
    result.nodes[id][1] !== original.nodes[id][1];
  return constraints
    .filter((c) =>
      c.kind === "sameRank"
        ? c.nodes.some(moved)
        : c.kind === "pin" && c.strength === "required" && moved(c.node),
    )
    .map((c) => c.path!);
}

function inspectCandidate(
  result: LayoutResult,
  constraints: Constraint[],
  conflicts: readonly string[],
  original: LayoutResult,
): AlignmentCandidate {
  if (!conflicts.length) return { status: "determined", result };
  const hints = constraints.filter((c) => c.kind === "sameRank");
  const paths = movedHintPaths(constraints, original, result);
  const context = paths.length
    ? `Cannot route hints ${paths.join(", ")}; `
    : "";
  return {
    status: "routing-failed",
    hints,
    conflicts,
    message: `${context}no routable placement found from the engine drawing: arrows ${conflicts.join(", ")}`,
  };
}
