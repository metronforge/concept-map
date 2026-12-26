import type { ResolvedMap, SourceMap } from "../../schema.js";
import type { Measurer } from "../ports.js";
import { polylines } from "../stages/paths.js";
import type { LayoutGraph, LayoutResult } from "../types.js";
import { atWidth, drawingSize } from "../width.js";
import { fontTableMeasurer } from "../measure.js";
import { TEXT } from "../node-attachments.js";
import type { LabelMeasurer } from "../measurement.js";
import { routeEdges, publishRoutes } from "./right-angle-annotations.js";
import { narrowWidthEm, type DrawingOptions } from "../work.js";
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
  if (placer !== "dagre") return drawing;
  const space = channelSpace(drawing);
  const display = displayMeasure(drawing, measure, work);
  const graph = {
    edges: routeEdges(drawing, display === measure ? undefined : display),
  };
  const parallel = parallelGroups(graph.edges);
  const original = drawInput(drawing, parallel.length > 0, space);
  if (!original) return drawing;
  const geometry = rightAngleObstacles(source, drawingSize(display));
  const plans = rightAngledGraph(graph, source, parallel, display, work);
  const candidate = tryChannels(
    { ...plans, geometry },
    original,
    space.viewBox,
  );
  if (!candidate) return drawing;
  const attached = await finishPorts(source, drawing, space.restore(candidate));
  if (!attached) return drawing;
  const proposed = publishRoutes(drawing, graph, attached, display);
  return selectRightAngled(source, drawing, proposed, display);
}

function displayMeasure(
  drawing: ResolvedMap,
  measure: Measurer,
  work: DrawingOptions,
) {
  const width = work[narrowWidthEm] ?? work.widthEm;
  return width === undefined
    ? measure
    : atWidth(
        work[narrowWidthEm] === undefined ? measure : fontTableMeasurer,
        drawing,
        width,
      );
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
  const textSize = drawingSize(measure);
  // The report gives the final text size to the measurer. The placement
  // measurer already has that scale, so give it the nominal style.
  const measureLabel: LabelMeasurer = (text, style) =>
    measure.measure(text, {
      ...style,
      fontSize: (style.fontSize / textSize) * TEXT,
    });
  const options = { textSize, measureLabel };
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
  const ordinary = {
    edges: graph.edges.map(({ id, from, to }) => ({ id, from, to })),
    attempt: work.attempt,
  };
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
