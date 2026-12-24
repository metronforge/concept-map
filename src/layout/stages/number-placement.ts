import type { NodeTextMeasurer } from "../occupied-extent.js";
import type { ResolvedMap } from "../../schema.js";
import type { LayoutBox, LayoutPoint, LabelSize } from "../types.js";
import { placeBadge } from "./badge-placement.js";
import { occupiedExtents } from "../occupied-extent.js";
import { stepBox, TEXT } from "../node-attachments.js";
import { together, visibility } from "./visibility.js";

export function labelBox(
  at: LayoutPoint,
  size: LabelSize,
  padding: number,
): LayoutBox {
  return [
    at[0] + (size.left ?? 0) - padding,
    at[1] - (size.ascent ?? (size.height * 5) / 6) - padding,
    size.width + 2 * padding,
    size.height + 2 * padding,
  ];
}

/** One number-placement stage for engine output and measured hand drawings.
 * A number avoids boxes, labels and the numbers painted in a same state. */
export function placeNumbers(
  map: ResolvedMap,
  fixed: ReadonlySet<string> = new Set(),
  measure?: NodeTextMeasurer,
  displayedLabels?: LayoutBox[],
  size = TEXT,
): ResolvedMap {
  const states = visibility(map);
  const placed = fixedNumberBoxes(map, fixed, size);
  const { obstacles, search } = numberObstacles(
    map,
    measure,
    displayedLabels,
    size,
  );
  const badge = (id: string, at: LayoutPoint) => {
    const near = placed
      .filter((other) => together(map, states, id, other.id))
      .map((other) => other.box);
    const point = placeBadge(
      at,
      obstacles.concat(near),
      map.viewBox,
      search.concat(near),
      size,
    );
    placed.push({ id, box: stepBox(point, 0, size) });
    return point;
  };
  const result = JSON.parse(JSON.stringify(map)) as ResolvedMap;
  for (const [id, edge] of Object.entries(result.edges))
    if (edge.badge && !fixed.has(`step:${id}`))
      edge.badge = badge(`step:${id}`, edge.badge);
  for (const [i, scenario] of result.scenarios.entries())
    for (const repeat of scenario.repeatBadges ?? []) {
      const id = `repeat:${i}:${repeat.step}`;
      if (!fixed.has(id)) repeat.at = badge(id, repeat.at);
    }
  return result;
}

function numberObstacles(
  map: ResolvedMap,
  measure?: NodeTextMeasurer,
  displayedLabels?: LayoutBox[],
  size = TEXT,
) {
  const obstacles = Object.values(occupiedExtents(map, size, measure)).map(
    (n) => n.box,
  );
  if (displayedLabels) obstacles.push(...displayedLabels);
  const search = obstacles.slice();
  for (const [id, edge] of Object.entries(map.edges)) {
    if (!edge.label?.text) continue;
    const size = map.measurement!.labels[id];
    const padding = size.padding ?? 0;
    obstacles.push(labelBox(edge.label.at, size, padding));
    search.push(
      labelBox(edge.label.at, size, Math.max(4, Math.ceil(padding / 4) * 4)),
    );
  }
  return { obstacles, search };
}

function fixedNumberBoxes(
  map: ResolvedMap,
  fixed: ReadonlySet<string>,
  size: number,
) {
  const points = Object.entries(map.edges).flatMap(([id, edge]) =>
    edge.badge && fixed.has(`step:${id}`)
      ? [{ id: `step:${id}`, at: edge.badge }]
      : [],
  );
  for (const [i, scenario] of map.scenarios.entries())
    for (const repeat of scenario.repeatBadges ?? []) {
      const id = `repeat:${i}:${repeat.step}`;
      if (fixed.has(id)) points.push({ id, at: repeat.at });
    }
  return points.map(({ id, at }) => ({ id, box: stepBox(at, 0, size) }));
}
