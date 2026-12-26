import type { ResolvedMap } from "../../schema.js";
import type { Measurer } from "../ports.js";
import type { LabelSize, LayoutEdge, LayoutResult } from "../types.js";
import { badgePositions } from "../badges.js";
import { labelBaseline, polylinePath } from "../geometry.js";
import { drawingSize } from "../width.js";
import { routeEdges } from "./right-angle-annotations.js";
import type { Contact } from "../stages/quality.js";
import { checkThresholds } from "../stages/contact-inputs.js";
import { placeLabels } from "../stages/label-placement.js";
import { placeAnnotations } from "../stages/placement.js";
import type { NodeTextMeasurer } from "../occupied-extent.js";

export function publishObstructionRoute(
  drawing: ResolvedMap,
  edge: LayoutEdge,
  candidate: LayoutResult,
  display: Measurer,
  text: NodeTextMeasurer,
  fixed: ReadonlySet<string>,
) {
  const { id, label } = edge;
  const route = candidate.edges[id];
  const badge = badgePositions(
    { edges: [edge] },
    candidate,
    drawingSize(display),
  )[id];
  const updated = {
    ...drawing.edges[id],
    path: polylinePath(route.points),
    badge,
  };
  if (updated.label && route.label && label)
    updated.label = { ...updated.label, at: labelBaseline(route.label, label) };
  const revised: ResolvedMap = {
    ...drawing,
    edges: { ...drawing.edges, [id]: updated },
    scenarios: updateRepeats(drawing, id, () => badge),
  };
  return placeAnnotations(
    revised,
    fixed,
    text,
    undefined,
    drawingSize(display),
  );
}

/** The checked drawing keeps every other arrow's placed annotations. */
export function fixedRouteAnnotations(map: ResolvedMap, edge: string) {
  const fixed = new Set<string>();
  for (const id of Object.keys(map.edges)) {
    if (id === edge) continue;
    fixed.add(`label:${id}`);
    fixed.add(`step:${id}`);
  }
  for (const [i, scenario] of map.scenarios.entries())
    for (const badge of scenario.repeatBadges ?? [])
      if (badge.edge !== edge) fixed.add(`repeat:${i}:${badge.step}`);
  return fixed;
}

function updateRepeats(
  map: ResolvedMap,
  edge: string,
  anchor: (
    scenario: number,
    repeat: number,
  ) => LayoutResult["edges"][string]["points"][number],
) {
  return map.scenarios.map((scenario, i) => {
    if (!scenario.repeatBadges?.some((badge) => badge.edge === edge))
      return scenario;
    return {
      ...scenario,
      repeatBadges: scenario.repeatBadges.map((badge, j) =>
        badge.edge === edge ? { ...badge, at: anchor(i, j) } : badge,
      ),
    };
  });
}

/** Retry only labels involved in new contacts. Reserve the checker's clear gap
 * around their ink while using the ordinary annotation placement. */
export function replaceContactLabels(
  map: ResolvedMap,
  display: Measurer,
  contacts: readonly Contact[],
  text: NodeTextMeasurer,
) {
  const moving = new Set(contacts.map(({ a }) => a));
  const size = drawingSize(display);
  const { margin } = checkThresholds({ textSize: size });
  const fixed = new Set<string>();
  const labels: NonNullable<ResolvedMap["measurement"]>["labels"] =
    Object.create(null);
  for (const { id, label } of routeEdges(map, display)) {
    if (!label) continue;
    const key = `label:${id}`;
    if (moving.has(key)) labels[id] = withClearance(label, margin);
    else {
      labels[id] = label;
      fixed.add(key);
    }
  }
  const sized = { ...map, measurement: { name: display.name, labels } };
  const placed = placeLabels(sized, fixed, text, size);
  const edges = Object.keys(placed.edges);
  return edges.some((id) => placed.edges[id] !== map.edges[id])
    ? { ...map, edges: placed.edges }
    : map;
}

function withClearance(label: LabelSize, gap: number): LabelSize {
  const { width, height, left = 0, ascent = (height * 5) / 6 } = label;
  return {
    ...label,
    width: width + 2 * gap,
    height: height + 2 * gap,
    left: left - gap,
    ascent: ascent + gap,
  };
}
