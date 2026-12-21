import type { LayoutResult } from "../types.js";
import type { DrawingFacts } from "../route-facts.js";
import { boundaries } from "./channel-grid.js";
import { corridor, validTracks } from "./channel-spacing.js";
import {
  channelPaths,
  type ChannelGraph,
  type ChannelProblem,
  type ChannelPath as Path,
} from "./channel-layout.js";
import { routeIssues } from "./route-audit.js";

type Edge = ChannelProblem["edges"][number];

/** First fit the guide between the circles. For a detour, give the
 * turn into the port room on either axis, up to the next grid boundary. */
function shift(problem: ChannelProblem, edge: Edge, route: Path, axes: number) {
  const points = route.points.map((p) => [...p]);
  const circles = !axes && problem.obstacles!(edge).filter((s) => s.circle);
  for (
    let i = points.length - 3;
    i > 0 && (circles || i >= points.length - 4);
    i--
  ) {
    const a = points[i],
      b = points[i + 1];
    const k = a[0] === b[0] ? 0 : 1,
      l = 1 - k,
      x = a[k];
    let target = x;
    if (circles) {
      const [lo, hi] = corridor(
        circles,
        l,
        Math.min(a[l], b[l]),
        Math.max(a[l], b[l]),
        x,
      );
      if (lo < hi && (x < lo || x > hi)) target = (lo + hi) / 2;
    } else if (axes & (1 << k)) {
      const sign = Math.sign(x - edge.to.point[k]);
      const room = boundaries(problem.nodes, k)
        .map((v) => (v - x) * sign)
        .filter((v) => v > 0);
      target = x + (sign * Math.min(...room)) / 2;
    }
    if (Number.isFinite(target)) a[k] = b[k] = target;
  }
  return { id: edge.id, points };
}

/** The checker puts the label first for all label contacts. */
function crowdedLabels(
  facts: (r: LayoutResult) => DrawingFacts,
  before: LayoutResult,
) {
  let known: Set<string>;
  return (result: LayoutResult) =>
    facts(result).pairs.flatMap(({ id, contact }) =>
      contact.a.startsWith("label:") &&
      !(known ??= new Set(facts(before).pairs.map((p) => p.id))).has(id)
        ? [contact.a.slice("label:".length)]
        : [],
    );
}

/** A sketch's original channel midlines give a reference for label positions.
 * A guide obstructed by a number is never a solution. A split track can
 * keep the label clear when the nearest open midline would crowd it. */
export function sketchChannels(
  facts: (result: LayoutResult) => DrawingFacts,
): NonNullable<ChannelGraph["tracks"]> {
  return (problem, assemble) => {
    const guides = channelPaths({
      ...problem,
      obstacles: (edge) => problem.obstacles!(edge).filter((s) => !s.circle),
    });
    const before = assemble(guides);
    if (!before) return assemble(channelPaths(problem));
    const paths = guides as Path[];
    const hit = new Set(
      paths
        .filter((r, i) => routeIssues(problem, problem.edges[i], r).length)
        .map((r) => r.id),
    );
    if (!hit.size) return before;

    const routes = channelPaths(problem);
    const proposal = assemble(routes);
    if (!proposal) return null;
    const crowded = crowdedLabels(facts, before);
    const labels = crowded(proposal);
    if (!labels.length) return proposal;
    for (const edge of labels) hit.add(edge);
    // Try the straight gap first, then split x, y or both on the detour.
    for (const axes of [0, 1, 2, 3]) {
      const base = axes ? (routes as Path[]) : paths;
      const shifted = base.map((r, i) =>
        hit.has(r.id) ? shift(problem, problem.edges[i], r, axes) : r,
      );
      if (!validTracks(problem, base, shifted)) continue;
      const candidate = assemble(shifted)!;
      if (!crowded(candidate).length) return candidate;
    }
    return proposal;
  };
}
