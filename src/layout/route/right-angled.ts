import type { ResolvedMap, SourceMap } from "../../schema.js";
import type { Measurer } from "../ports.js";
import { polylines } from "../stages/paths.js";
import type { LayoutBox, LayoutGraph, LayoutResult } from "../types.js";
import { atWidth, drawingSize } from "../width.js";
import { fontTableMeasurer } from "../measure.js";
import { routeEdges, publishRoutes } from "./right-angle-annotations.js";
import { narrowWidthEm, type DrawingOptions } from "../work.js";
import { routeLayout } from "./channel-layout.js";
import { routeFree } from "./channel-free.js";
import { statedHints } from "../hints.js";
import { orthogonal, lineEpsilon } from "../stages/orthogonal.js";
import { parallelGroups, separateTracks } from "./right-angle-tracks.js";
import { deriveIntent } from "../intent.js";
import { boxPorts, outlinePortsHold } from "./right-angle-ports.js";
import { channelSpace } from "./right-angle-space.js";
import { repairRightAngles } from "./right-angle-repairs.js";
import { rightAngleScreen } from "./right-angle-screen.js";
import { routeWithFramePorts } from "./right-angle-frames.js";
import { routeLineScores } from "./shared-lines.js";
import { rightAngleObstacles } from "./right-angle-obstacles.js";

export async function rightAngledDrawing(
  source: SourceMap,
  drawing: ResolvedMap,
  placer: string,
  measure: Measurer,
  work: DrawingOptions,
) {
  const space = channelSpace(drawing);
  const display = displayMeasure(drawing, measure, work);
  const graph = {
    edges: routeEdges(drawing, display === measure ? undefined : display),
  };
  const parallel = parallelGroups(graph.edges);
  const original = drawInput(drawing, placer, parallel.length > 0, space);
  if (!original) return drawing;
  const plans = {
    ...rightAngledGraph(graph, source, parallel, display, work),
    geometry: rightAngleObstacles(source, drawingSize(display)),
  };
  const accepts = await rightAngleScreen(source, drawing, display);
  const publish = async (candidate: LayoutResult) => {
    const attached = await finishPorts(
      source,
      drawing,
      space.restore(candidate),
    );
    return attached && publishRoutes(drawing, graph, attached, display);
  };
  const attempts = routeAttempts(plans, original, space, source, drawing);
  return (await firstSafeRoute(attempts, publish, accepts)) ?? drawing;
}

function routeAttempts(
  plans: Parameters<typeof routeLayout>[0],
  original: LayoutResult,
  space: ReturnType<typeof channelSpace>,
  source: SourceMap,
  drawing: ResolvedMap,
) {
  const { viewBox, toGrid } = space;
  const frames = Object.fromEntries(
    Object.entries(drawing.frames).map(
      ([
        id,
        {
          box: [x, y, w, h],
        },
      ]) => [id, [...toGrid([x, y]), w, h] as LayoutBox],
    ),
  );
  const first = tryChannels(() =>
    routeWithFramePorts(plans, original, viewBox, frames),
  );
  const sides = statedHints(source).filter((hint) => hint.kind === "side");
  let facing: LayoutResult | null = null;
  return [
    () => first,
    () => (facing = routeFree(plans, original, viewBox, sides)),
    () => facing && repairRightAngles(plans, facing, viewBox),
    () => first && repairRightAngles(plans, first, viewBox),
  ];
}

async function firstSafeRoute(
  attempts: (() => LayoutResult | null)[],
  publish: (trial: LayoutResult) => Promise<ResolvedMap | undefined>,
  accepts: (drawing: ResolvedMap) => boolean,
) {
  for (const attempt of attempts) {
    const trial = tryChannels(attempt);
    const drawing = trial && (await publish(trial));
    if (drawing && accepts(drawing)) return drawing;
  }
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

function tryChannels(attempt: () => LayoutResult | null) {
  try {
    return attempt();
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
  placer: string,
  parallel: boolean,
  space: ReturnType<typeof channelSpace>,
): LayoutResult | undefined {
  const edges: LayoutResult["edges"] = Object.create(null);
  const tolerance = placer === "elk" ? lineEpsilon : 0;
  const needsTracks = placer !== "elk" && parallel;
  let slanted = false;
  for (const [id, edge] of Object.entries(drawing.edges)) {
    const [points, extra] = polylines(edge.path, true);
    if (!points || extra) return;
    slanted ||= !orthogonal(points, tolerance);
    const boundary = boxPorts(
      drawing,
      id,
      points.map(([x, y]) => [x, y]),
    );
    edges[id] = { points: boundary.map(space.toGrid) };
  }
  if (!slanted && !needsTracks && !routeLineScores(drawing.edges).shared.length)
    return;
  return { nodes: space.nodes, edges, lanes: {} };
}
