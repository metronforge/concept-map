import { byDrawing } from "./drawing-cache.js";
import { sketchChannels } from "./route/channel-attachments.js";
import { routingFacts } from "./route-facts.js";
import { atWidth } from "./width.js";
import type { ResolvedMap, SourceMap } from "../schema.js";
import type { LayoutProblem } from "./problem.js";
import type { LayoutResult } from "./types.js";
import type { Measurer } from "./ports.js";
import type { RecordSketchConflict } from "./relations/sketch-order.js";
import { problemGraph } from "./build-problem.js";
import { jointSketchPlacement } from "./relations/joint-placement.js";
import { normalizeRelations } from "./math/normalize.js";
import { checkObjectiveCertificate } from "./math/check-objective.js";
import { routeJointSketch } from "./route/joint-route.js";
import { routeBounds } from "./route/channel-layout.js";
import { resolveJointSketch } from "./resolve-joint-sketch.js";
import { nodeTextAt } from "./measured-node-text.js";
import { sketchGeometry } from "./sketch-geometry.js";
import { jointSafety } from "./joint-safety.js";

function jointTracks(
  source: SourceMap,
  draw: (result: LayoutResult) => ResolvedMap,
  measurer: Measurer,
  widthEm?: number,
) {
  return sketchChannels((result) => {
    const map = draw(result);
    return routingFacts(source, map, {
      measureLabel: atWidth(measurer, map, widthEm),
    });
  });
}

/** One optimum and one route, or the engine fallback. Keep the reserved drawing
 * that passed both safety checks; resolving its routes again loses that reserve.
 * The caller still compares it with the existing preferred-sketch drawing. */
export function proposeJointSketch(
  source: SourceMap,
  problem: LayoutProblem,
  original: LayoutResult,
  measurer: Measurer,
  widthEm?: number,
  record?: RecordSketchConflict,
  incumbent?: ResolvedMap,
  geometry = sketchGeometry(source, nodeTextAt(source, measurer)),
) {
  const graph = { ...problemGraph(problem), geometry };
  const draw = byDrawing((result: LayoutResult) =>
    resolveJointSketch(source, graph, result, measurer, widthEm),
  );
  const engine = draw(original);
  const fallback = { result: original, resolved: engine, placement: null };
  const { textAt } = geometry;
  const { text } = geometry(original.nodes);
  const placement = jointSketchPlacement(problem, original, record, text);
  if (!placement) return fallback;
  const result = routeJointSketch(
    { ...graph, tracks: jointTracks(source, draw, measurer, widthEm) },
    original,
    placement.nodes,
    routeBounds(placement.nodes),
    problem.constraints,
  );
  if (!result || !certifiedRoute(placement, result)) return fallback;
  const resolved = draw(result);
  const refinement = widthEm === undefined ? undefined : { measurer, widthEm };
  const screen = jointSafety(source, engine, measurer, refinement, textAt);
  const decision = screen(resolved, incumbent);
  // Keep the measured proposal for the selector's explanation if it lost
  // only to the incumbent. This cannot turn a rejection into a win.
  if (!decision.accepted && (!incumbent || !screen(resolved).accepted))
    return fallback;
  return { result, resolved, placement, ...decision };
}

/** Certify the routed boxes, rather than a placement saved before routing. */
function certifiedRoute(
  placement: NonNullable<ReturnType<typeof jointSketchPlacement>>,
  result: LayoutResult,
) {
  const graph = normalizeRelations(placement.system);
  const positions = [
    0,
    ...graph.variables.map((name, i) => {
      const box = result.nodes[name.slice(2)];
      return box
        ? box[name.startsWith("x.") ? 0 : 1] * 64
        : placement.positions[i + 1];
    }),
  ];
  return checkObjectiveCertificate(
    graph,
    placement.terms,
    positions,
    placement.certificate,
  );
}
