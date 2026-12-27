import type { ResolvedMap } from "../../schema.js";
import { badgePositions } from "../badges.js";
import { besideRoute, labelBaseline, polylinePath } from "../geometry.js";
import { measured } from "../measured.js";
import { TEXT } from "../node-attachments.js";
import { placeMeasuredAnnotations } from "../place-measured-annotations.js";
import type { Measurer } from "../ports.js";
import type { LayoutGraph, LayoutResult } from "../types.js";
import { drawingSize } from "../width.js";

export function routeEdges(
  drawing: ResolvedMap,
  display?: Measurer,
): LayoutGraph["edges"] {
  const labels = drawing.measurement?.labels;
  const measure = display?.measure.bind(display);
  return Object.entries(drawing.edges).map(([id, { from, to, label }]) => ({
    id,
    from,
    to,
    label:
      measure && label
        ? measured(measure, label.text, {
            fontSize: TEXT,
            mono: true,
            edge: id,
          })
        : labels && Object.hasOwn(labels, id)
          ? labels[id]
          : undefined,
  }));
}

/** Show the proposed paths alone. The checks that read only paths and boxes can
 * refuse a proposal before the search for clear label and number positions. */
export function drawRoutes(
  drawing: ResolvedMap,
  { edges: routes }: LayoutResult,
): ResolvedMap {
  const edges = Object.fromEntries(
    Object.entries(drawing.edges).map(([id, edge]) => [
      id,
      { ...edge, path: polylinePath(routes[id].points) },
    ]),
  );
  return { ...drawing, edges };
}

export function publishRoutes(
  drawing: ResolvedMap,
  graph: Pick<LayoutGraph, "edges">,
  candidate: LayoutResult,
  measure: Measurer,
) {
  // Use the final route, including its actual outline ends, for annotation seeds.
  const positioned = labelRoutes(graph, candidate);
  const badges = badgePositions(graph, positioned, drawingSize(measure));
  const edges: ResolvedMap["edges"] = Object.create(null);
  for (const { id, label } of graph.edges) {
    const before = drawing.edges[id];
    const route = positioned.edges[id];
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
  const scenarios = repeatAnchors(drawing.scenarios, badges);
  const labels = Object.fromEntries(
    graph.edges.flatMap(({ id, label }) => (label ? [[id, label]] : [])),
  );
  const measurement = { name: measure.name, labels };
  return placeMeasuredAnnotations(
    { ...drawing, edges, scenarios, measurement },
    measure,
  ).resolved;
}

function repeatAnchors(
  scenarios: ResolvedMap["scenarios"],
  badges: ReturnType<typeof badgePositions>,
) {
  return scenarios.map((scenario) =>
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
}

function labelRoutes(
  graph: Pick<LayoutGraph, "edges">,
  result: LayoutResult,
): LayoutResult {
  const edges = { ...result.edges };
  for (const { id, label } of graph.edges) {
    if (!label) continue;
    const route = result.edges[id];
    edges[id] = {
      ...route,
      label: besideRoute(route.points, label.width, label.height),
    };
  }
  return { ...result, edges };
}
