import type { SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import { isStatedRelation } from "./problem.js";
import { statedProposal } from "./stated-proposal.js";
import type { Measurer } from "./ports.js";
import type { PlacementOutcome } from "./outcomes.js";
import type { LayoutResult, UnsupportedHint } from "./types.js";
import type { RouteRefinement } from "./inspect-routes.js";
import { createRouteInspector } from "./inspect-routes.js";
import { problemGraph } from "./build-problem.js";
import { routeAligned } from "./same-rank.js";
import {
  lanesOf,
  grownLanes,
  declaredDrawingOrder,
  retainedCompactLanes,
} from "./relation-lanes.js";
import type { RelationHint, Route } from "./relation-selection.js";
import type { selectMeasuredPreferences } from "./stated-preferences.js";
import { selectRelations } from "./relation-selection.js";
import type { StatedSourceAuthority } from "./stated-source-authority.js";
import type { StatedInput } from "./relations/stated-solve.js";
import { StatedRelationsError } from "./stated-errors.js";

type Box = [number, number, number, number];
type Placed = Extract<PlacementOutcome, { kind: "placed" }>;

function statedInput(
  source: SourceMap,
  problem: LayoutProblem,
  outcome: Placed,
  proposal: NonNullable<ReturnType<typeof statedProposal>>,
): StatedInput {
  const direction = source.direction ?? "down";
  const lanes = lanesOf(problem, outcome.result, direction === "right" ? 0 : 1);
  return {
    boxes: proposal.boxes,
    requireOriginalExclusion: true,
    direction,
    lanes,
    proposalReorderedLanes: lanes.some(
      (lane, i) => lane.id !== problem.groups[i].id,
    ),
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
  const order = declaredDrawingOrder(problem, input);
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
    if (!moved && !input.proposalReorderedLanes)
      return { result, conflicts: [] };
    const lanes =
      retainedCompactLanes(result, order, boxes, along) ??
      grownLanes(result, order, boxes, along);
    if (Object.values(lanes).some(([, , w, h]) => !(w > 0 && h > 0)))
      return unresolvedGeometry([]);
    return routeAligned(
      graph,
      result,
      boxes,
      lanes,
      [...problem.constraints],
      inspect,
    );
  };
}

function relationHints(problem: LayoutProblem, outcome: Placed) {
  const dropped = new Set((outcome.dropped ?? []).map((h) => h.path));
  return problem.constraints.flatMap<RelationHint>((c) => {
    if (c.origin !== "stated" || c.path === undefined) return [];
    if (c.kind === "sameRank" && !dropped.has(c.path))
      return [{ ...c, nodes: [...c.nodes], origin: "stated", path: c.path }];
    return isStatedRelation(c)
      ? [{ ...c, origin: "stated", path: c.path }]
      : [];
  });
}

function unresolvedGeometry(paths: readonly string[]): never {
  throw new StatedRelationsError({
    status: "undecided",
    paths,
    message:
      "the proposal dimensions did not produce a checked measured placement",
  });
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
  authority?: StatedSourceAuthority,
  preferences?: typeof selectMeasuredPreferences,
): Placed {
  const hints = relationHints(problem, outcome);
  const proposal = statedProposal(
    problem,
    outcome.result.nodes,
    authority?.compiled.measurement.nodes,
  );
  const paths = () =>
    hints
      .filter(({ strength }) => strength === "required")
      .map(({ path }) => path);
  if (!proposal) return unresolvedGeometry(paths());
  const input = {
    ...statedInput(source, problem, outcome, proposal),
    verifySourceExclusion: authority?.exclusion(proposal.boxes),
    sourceRows: authority?.projection(),
  };
  const route = router(source, problem, input, outcome, measurer, refinement);
  const chosen =
    (authority && preferences?.(authority, input, hints, route)) ??
    routeRelations(input, hints, route);
  if (authority || proposal.changed || outcome.sketch?.repairedAttachments) {
    const checked = authority?.membership(
      authority.compiled.scope,
      chosen.result.nodes,
    );
    if (!checked) return unresolvedGeometry(paths());
    checked.release();
  }
  return mergeDropped(outcome, chosen.result, chosen.unsupported);
}

/** Retry only accepted hints; preserve earlier placement diagnostics. Each
 * failed attempt drops at least one preference, so retries are bounded. */
function routeRelations(
  input: StatedInput,
  hints: RelationHint[],
  route: Route,
) {
  const selection = selectRelations(input, hints);
  const unsupported = selection.unsupported;
  for (;;) {
    const chosen = route(selection.boxes);
    if (!chosen.conflicts.length) return { result: chosen.result, unsupported };
    // Selection puts required hints first, then preferences in source order.
    const { accepted } = selection;
    const hint = selection.rollback();
    if (!hint)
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
    sketch: outcome.sketch && { ...outcome.sketch, preserveAttachments: true },
  };
}
