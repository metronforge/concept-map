import type { ResolvedMap, SourceMap } from "../../schema.js";
import { badgePositions } from "../badges.js";
import { labelBaseline, polylinePath } from "../geometry.js";
import { placeMeasuredAnnotations } from "../place-measured-annotations.js";
import type { Measurer } from "../ports.js";
import { polylines } from "../stages/paths.js";
import type { LayoutGraph, LayoutResult } from "../types.js";
import { drawingSize } from "../width.js";
import type { DrawingOptions } from "../work.js";
import { routeLayout } from "./channel-layout.js";
import { parallelGroups, separateTracks } from "./right-angle-tracks.js";
import { deriveIntent } from "../intent.js";
import { boxPorts, orthogonal, outlinePortsHold } from "./right-angle-ports.js";
import { channelSpace } from "./right-angle-space.js";
import { rightAngleObstacles } from "./right-angle-obstacles.js";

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
  const space = channelSpace(drawing);
  const graph = { edges: routeEdges(drawing) };
  const parallel = parallelGroups(graph.edges);
  const original = drawInput(drawing, parallel.length > 0, space);
  if (!original) return drawing;
  const geometry = rightAngleObstacles(source, drawingSize(measure));
  const plans = rightAngledGraph(graph, source, parallel, measure, work);
  const candidate = tryChannels(
    { ...plans, geometry },
    original,
    space.viewBox,
  );
  if (!candidate) return drawing;
  const attached = await finishPorts(source, drawing, space.restore(candidate));
  if (!attached) return drawing;
  const proposed = publishRoutes(drawing, graph, attached, measure);
  return selectRightAngled(source, drawing, proposed, measure);
}

function tryChannels(
  graph: Parameters<typeof routeLayout>[0],
  original: LayoutResult,
  viewBox: Parameters<typeof routeLayout>[3],
) {
  try {
    return routeLayout(graph, original, original.nodes, viewBox);
  } catch (error) {
    if (
      error instanceof Error &&
      "kind" in error &&
      error.kind === "layout-budget"
    )
      return null;
    throw error;
  }
}

async function finishPorts(
  source: SourceMap,
  drawing: ResolvedMap,
  candidate: LayoutResult,
) {
  if (!Object.values(source.kinds ?? {}).some(({ shape }) => shape))
    return candidate;
  const { attachOutlines } = await import("../attach-outline.js");
  const attached = attachOutlines(source, candidate);
  return outlinePortsHold(drawing, attached) ? attached : undefined;
}

async function selectRightAngled(
  source: SourceMap,
  drawing: ResolvedMap,
  proposed: ResolvedMap,
  measure: Measurer,
) {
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

function rightAngledGraph(
  graph: Pick<LayoutGraph, "edges">,
  source: SourceMap,
  parallel: string[][],
  measure: Measurer,
  work: DrawingOptions,
) {
  const ordinary = { ...graph, attempt: work.attempt };
  if (!parallel.length) return ordinary;
  const main =
    work.intent === false
      ? undefined
      : deriveIntent(source).find((hint) => hint.kind === "mainPath");
  const tracks: NonNullable<
    import("./channel-layout.js").ChannelGraph["tracks"]
  > = (problem, assemble) =>
    assemble(
      separateTracks(
        problem,
        parallel,
        main?.edges ?? [],
        drawingSize(measure),
        work.attempt,
      ),
    );
  return { ...ordinary, tracks };
}

function drawInput(
  drawing: ResolvedMap,
  needsTracks: boolean,
  space: ReturnType<typeof channelSpace>,
): LayoutResult | undefined {
  const edges: LayoutResult["edges"] = Object.create(null);
  let slanted = false;
  for (const [id, edge] of Object.entries(drawing.edges)) {
    const [points, extra] = polylines(edge.path, true);
    if (!points || extra) return;
    slanted ||= !orthogonal(points);
    const boundary = boxPorts(
      drawing,
      id,
      points.map(([x, y]) => [x, y]),
    );
    edges[id] = { points: boundary.map(space.toGrid) };
  }
  if (!slanted && !needsTracks) return;
  return { nodes: space.nodes, edges, lanes: {} };
}

function routeEdges(drawing: ResolvedMap): LayoutGraph["edges"] {
  const labels = drawing.measurement?.labels;
  return Object.entries(drawing.edges).map(([id, { from, to }]) => ({
    id,
    from,
    to,
    label: labels && Object.hasOwn(labels, id) ? labels[id] : undefined,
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
