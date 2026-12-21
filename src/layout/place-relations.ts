import type { SourceMap } from "../schema.js";
import { isStatedRelation, type LayoutProblem } from "./problem.js";
import { statedProposal } from "./stated-proposal.js";
import type { Measurer } from "./ports.js";
import type { PlacementOutcome } from "./outcomes.js";
import type { LayoutResult, UnsupportedHint } from "./types.js";
import { attachmentGeometry } from "./route/channel-geometry.js";
import { inspectRoutes } from "./inspect-routes.js";
import {
  alignedDrawings,
  routeDrawings,
  type RouteDrawings,
  type RouteRefinement,
} from "./route-drawings.js";
import { problemGraph } from "./build-problem.js";
import { routeAligned } from "./route-aligned.js";
import {
  lanesOf,
  grownLanes,
  declaredDrawingOrder,
  retainedCompactLanes,
} from "./relation-lanes.js";
import type { RelationHint, Route } from "./relation-selection.js";
import type { routeStatedFallback } from "./stated-fallback.js";
import type { StatedInput } from "./relations/stated-solve.js";
import { StatedRelationsError } from "./stated-errors.js";
import { explainSourceExclusion } from "./source-exclusion.js";
import { occupiedNodeExtents } from "./occupied-extent.js";
import { TEXT } from "./node-attachments.js";
import { facingOverhang } from "./relations/occupied-separations.js";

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
  const occupied = occupiedNodeExtents(source, TEXT, proposal.boxes);
  return {
    attempt: problem.attempt,
    boxes: proposal.boxes,
    overhang: facingOverhang(proposal.boxes, (id) => occupied[id].box),
    requireOriginalExclusion: true,
    sourceExclusion: (preferred) =>
      explainSourceExclusion(source, problem, preferred),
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
    preferredPins: honouredPins(problem, proposal.boxes),
    sameRank: [],
    rankGap: 64,
    crossGap: 32,
  };
}

/** Preferred pins the drawing so far honours, box centre on the pin. They
 * enter the placement state as the sketch level of the objective, so a forced
 * move shifts other boxes before it leaves a sketched box. Pins the sketch
 * stage turned down stay out: pulling them back made arrows unroutable. */
function honouredPins(
  problem: LayoutProblem,
  boxes: Readonly<Record<string, readonly number[]>>,
): NonNullable<StatedInput["preferredPins"]> {
  return problem.constraints.flatMap((c) => {
    if (c.kind !== "pin" || c.strength !== "preferred" || c.origin !== "stated")
      return [];
    const box = boxes[c.node];
    const on = (i: 0 | 1) =>
      box !== undefined &&
      Math.abs(box[i]! + box[i + 2]! / 2 - c.position[i]) < 1 / 128;
    return on(0) && on(1) ? [{ node: c.node, at: c.position }] : [];
  });
}

function router(
  problem: LayoutProblem,
  input: StatedInput,
  result: LayoutResult,
  routes: RouteDrawings,
): Route {
  const graph = {
    ...routes.graph,
    geometry: attachmentGeometry(routes.source),
  };
  const along = input.direction === "right" ? 0 : 1;
  const order = declaredDrawingOrder(problem, input);
  const inspect = inspectRoutes(routes, result);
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
  fallback: typeof routeStatedFallback,
  refinement?: RouteRefinement,
): Placed {
  const hints = relationHints(problem, outcome);
  const proposal = statedProposal(problem, outcome.result.nodes);
  const paths = () =>
    hints
      .filter(({ strength }) => strength === "required")
      .map(({ path }) => path);
  if (!proposal) return unresolvedGeometry(paths());
  const input = statedInput(source, problem, outcome, proposal);
  const routes = alignedDrawings(
    outcome.routes ??
      routeDrawings(
        source,
        problemGraph(problem),
        outcome.result,
        measurer,
        refinement,
      ),
  );
  const route = router(problem, input, outcome.result, routes);
  const chosen = fallback(source, input, hints, route);
  return mergeDropped(outcome, routes, chosen.result, chosen.unsupported);
}

function mergeDropped(
  outcome: Placed,
  routes: RouteDrawings,
  result: LayoutResult,
  unsupported: UnsupportedHint[],
): Placed {
  if (result !== outcome.result) routes.winners.push(["relations", result]);
  return {
    ...outcome,
    routes: result === outcome.result ? outcome.routes : routes,
    result,
    dropped: [...(outcome.dropped ?? []), ...unsupported],
    sketch: outcome.sketch && { ...outcome.sketch, preserveAttachments: true },
  };
}
