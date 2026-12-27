import type { ResolvedMap, SourceMap } from "../../schema.js";
import type { Measurer } from "../ports.js";
import { polylines } from "../stages/paths.js";
import type { LayoutBox, LayoutPoint, LayoutResult } from "../types.js";
import { atWidth, drawingSize } from "../width.js";
import { fontTableMeasurer } from "../measure.js";
import {
  drawRoutes,
  routeEdges,
  publishRoutes,
} from "./right-angle-annotations.js";
import { narrowWidthEm, type DrawingOptions } from "../work.js";
import { routeLayout } from "./channel-layout.js";
import { statedHints } from "../hints.js";
import { LayoutBudgetError } from "../errors.js";
import { rightAngledGraph } from "./right-angle-tracks.js";
import { boxPorts, outlinePortsHold } from "./right-angle-ports.js";
import { channelSpace } from "./right-angle-space.js";
import { routeWithFramePorts } from "./right-angle-frames.js";
import { routeWithRoom } from "./right-angle-room-search.js";
import { roomPolicies } from "./right-angle-room-ports.js";

export function routeTrials(
  source: SourceMap,
  drawing: ResolvedMap,
  measure: Measurer,
  work: DrawingOptions,
  visit: () => boolean,
) {
  const space = channelSpace(drawing);
  const display = displayMeasure(drawing, measure, work);
  const graph = {
    edges: routeEdges(drawing, display === measure ? undefined : display),
  };
  const original = drawInput(drawing, space);
  if (!original) return;
  const scale = drawingSize(display) / 10.5;
  const plans = rightAngledGraph(graph, source, display, work);
  const propose = async (candidate: LayoutResult) => {
    const attached = await finishPorts(
      source,
      drawing,
      space.restore(candidate),
    );
    return (
      attached && {
        paths: drawRoutes(drawing, attached),
        publish: () => publishRoutes(drawing, graph, attached, display),
      }
    );
  };
  return {
    propose,
    display,
    scale,
    room: roomAttempts(source, plans, original, space.viewBox, scale, visit),
    ordinary: () => routeAttempt(plans, original, space, drawing),
  };
}

function roomAttempts(
  source: SourceMap,
  plans: Parameters<typeof routeLayout>[0],
  original: LayoutResult,
  viewBox: LayoutPoint,
  scale: number,
  visit: () => boolean,
) {
  const sides = statedHints(source).filter((hint) => hint.kind === "side");
  const axis = source.direction === "right" ? 0 : 1;
  return roomPolicies.map(
    (policy) => () =>
      routeWithRoom(
        plans,
        original,
        viewBox,
        scale,
        sides,
        axis,
        policy,
        visit,
      ),
  );
}

function routeAttempt(
  plans: Parameters<typeof routeLayout>[0],
  original: LayoutResult,
  space: ReturnType<typeof channelSpace>,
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
  return () => routeWithFramePorts(plans, original, viewBox, frames);
}

export function displayMeasure(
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

export function tryChannels(attempt: () => LayoutResult | null) {
  try {
    return attempt();
  } catch (error) {
    if (error instanceof LayoutBudgetError) return null;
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

function drawInput(
  drawing: ResolvedMap,
  space: ReturnType<typeof channelSpace>,
): LayoutResult | undefined {
  const edges: LayoutResult["edges"] = Object.create(null);
  for (const [id, edge] of Object.entries(drawing.edges)) {
    const [points, extra] = polylines(edge.path, true);
    if (!points || extra) return;
    const boundary = boxPorts(
      drawing,
      id,
      points.map(([x, y]) => [x, y]),
    );
    edges[id] = { points: boundary.map(space.toGrid) };
  }
  return { nodes: space.nodes, edges, lanes: {} };
}
