import type { ResolvedMap, SourceMap } from "../../schema.js";
import { viewport } from "../../schema/viewport.js";
import { badgePositions } from "../badges.js";
import { labelBaseline, polylinePath } from "../geometry.js";
import { boxesOf } from "../occupied-extent.js";
import { placeMeasuredAnnotations } from "../place-measured-annotations.js";
import type { Measurer } from "../ports.js";
import { polylines } from "../stages/paths.js";
import type { LayoutGraph, LayoutResult } from "../types.js";
import { drawingSize } from "../width.js";
import type { DrawingOptions } from "../work.js";
import { routeLayout } from "./channel-layout.js";

export async function rightAngledDrawing(
  source: SourceMap,
  drawing: ResolvedMap,
  placer: string,
  measure: Measurer,
  work: DrawingOptions,
) {
  if (
    placer !== "dagre" ||
    work.widthEm !== undefined ||
    drawingSize(measure) !== 10.5
  )
    return drawing;
  const [x, y, w, h] = viewport(drawing.viewBox);
  if (x || y || Object.values(source.kinds ?? {}).some(({ shape }) => shape))
    return drawing;
  const original = drawInput(drawing);
  if (!original) return drawing;
  const graph = { edges: routeEdges(drawing) };
  const candidate = routeLayout(
    { ...graph, attempt: work.attempt },
    original,
    original.nodes,
    [w, h],
  );
  if (!candidate) return drawing;
  const proposed = publishRoutes(drawing, graph, candidate, measure);
  const options = { measureLabel: measure };
  const { check } = await import("../stages/report.js");
  const report = check(source, proposed, options);
  if (
    report.constraints.some(
      ({ strength, holds }) => strength === "required" && holds === false,
    )
  )
    return drawing;
  return report.hard <= check(source, drawing, options).hard
    ? proposed
    : drawing;
}

function drawInput(drawing: ResolvedMap): LayoutResult | undefined {
  const edges: LayoutResult["edges"] = Object.create(null);
  let slanted = false;
  for (const [id, edge] of Object.entries(drawing.edges)) {
    const [points, extra] = polylines(edge.path, true);
    if (!points || extra) return;
    slanted ||= points
      .slice(1)
      .some(([x, y], i) => x !== points[i][0] && y !== points[i][1]);
    edges[id] = { points: points.map(([x, y]) => [x, y]) };
  }
  if (!slanted) return;
  return { nodes: boxesOf(drawing), edges, lanes: {} };
}

function routeEdges(drawing: ResolvedMap): LayoutGraph["edges"] {
  return Object.entries(drawing.edges).map(([id, { from, to }]) => ({
    id,
    from,
    to,
    label: drawing.measurement?.labels[id],
  }));
}

function publishRoutes(
  drawing: ResolvedMap,
  graph: Pick<LayoutGraph, "edges">,
  candidate: LayoutResult,
  measure: Measurer,
) {
  const badges = badgePositions(graph, candidate);
  const edges: ResolvedMap["edges"] = Object.create(null);
  for (const { id, label } of graph.edges) {
    const before = drawing.edges[id];
    const route = candidate.edges[id];
    edges[id] = {
      ...before,
      path: polylinePath(route.points),
      badge: badges[id],
    };
    if (before.label && label && route.label)
      edges[id].label = {
        ...before.label,
        at: labelBaseline(route.label, label),
      };
  }
  const scenarios = drawing.scenarios.map((scenario) =>
    scenario.repeatBadges
      ? {
          ...scenario,
          repeatBadges: scenario.repeatBadges.map((repeat) => ({
            ...repeat,
            at: badges[repeat.edge],
          })),
        }
      : scenario,
  );
  return placeMeasuredAnnotations({ ...drawing, edges, scenarios }, measure)
    .resolved;
}
