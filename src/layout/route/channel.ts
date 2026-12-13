import { channelGrid } from "./channel-grid.js";
import { shortestChannel } from "./channel-search.js";
import { spaceChannels } from "./channel-spacing.js";

type Edge = Parameters<typeof channelGrid>[1] & { id: string };
type Problem = {
  nodes: Parameters<typeof channelGrid>[0];
  edges: Edge[];
  viewBox?: [number, number];
};

/** Find independent paths, then assign ordered tracks when all paths exist. */
export function routeChannel(
  problem: Problem,
  options?: { stopOnFailure?: boolean },
) {
  const routes = [];
  for (const edge of problem.edges) {
    const points = shortestChannel(
      channelGrid(problem.nodes, edge, problem.viewBox),
      edge,
    );
    if (points) routes.push({ id: edge.id, points });
    else {
      routes.push({ id: edge.id, failure: "no channel path" });
      if (options?.stopOnFailure) return routes;
    }
  }
  if (problem.viewBox && routes.every((route) => route.points)) {
    return spaceChannels(
      { ...problem, viewBox: problem.viewBox, nodes: [...problem.nodes] },
      routes as { id: string; points: number[][] }[],
    );
  }
  return routes;
}
