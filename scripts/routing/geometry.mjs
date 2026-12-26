import { routeLineScores } from "../../dist/layout/route/shared-lines.js";

export function routingGeometry(edges) {
  const { slanted, bends, shared } = routeLineScores(edges);
  return {
    slanted,
    bends,
    overlaid: shared.reduce((sum, pair) => sum + pair.length, 0),
  };
}
