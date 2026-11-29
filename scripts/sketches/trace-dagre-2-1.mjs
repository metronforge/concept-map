import { bookMaps, sketchSource } from "../comparison/maps.mjs";
import { bends, geometryMetrics } from "../comparison/metrics.mjs";
import { fontTableMeasurer, refine } from "../../dist/layout/index.js";
import { dagreEngine } from "../../dist/layout/dagre.js";
import { buildProblem, problemGraph } from "../../dist/layout/build-problem.js";
import { createRouteInspector } from "../../dist/layout/inspect-routes.js";
import { asPlacer } from "../../dist/layout/legacy.js";
import { place } from "../../dist/layout/place.js";
import { sketchPlacement } from "../../dist/layout/relations/sketch-placement.js";
import { resolveMeasured } from "../../dist/layout/resolve-measured.js";
import { routeLayout } from "../../dist/layout/route/channel-layout.js";
import { routeMoved } from "../../dist/layout/route/channel-moved.js";
import { sketchOrder } from "../../dist/layout/sketch-agreement.js";
import { safeSketch } from "../../dist/layout/sketch-safety.js";
import { placeAnnotations } from "../../dist/layout/stages/placement.js";
import { atWidth } from "../../dist/layout/width.js";

const source = sketchSource(bookMaps().find(({ id }) => id === "2-1").manual);

// Feed the channel router two facing ports at the midpoint of the overlap.
function alignReturn(graph, route, bounds, id) {
  const edge = graph.edges.find((e) => e.id === id);
  const from = route.nodes[edge.from],
    to = route.nodes[edge.to];
  const left = Math.max(from[0], to[0]);
  const right = Math.min(from[0] + from[2], to[0] + to[2]);
  if (right <= left || from[1] <= to[1] + to[3]) return null;
  const x = (left + right) / 2;
  const points = [
    [x, from[1]],
    [x, to[1] + to[3]],
  ];
  const seed = { ...route, edges: { ...route.edges, [id]: { points } } };
  return routeLayout({ ...graph, edges: [edge] }, seed, route.nodes, bounds);
}

async function trace(measurer, refinement) {
  const problem = buildProblem(source, measurer.measure);
  const graph = problemGraph(problem);
  const outcome = await place(problem, asPlacer(dagreEngine));
  if (outcome.kind !== "placed") throw new Error(outcome.kind);
  const original = outcome.result;
  const nodes = sketchPlacement(problem, original, 0);
  const bounds = [0, 1].map(
    (axis) =>
      Math.max(
        ...Object.values(nodes).map((box) => box[axis] + box[axis + 2]),
      ) + 20,
  );
  const pins = new Set(
    problem.constraints.filter((h) => h.kind === "pin").map((h) => h.node),
  );
  const diagonal = routeMoved(graph, original, nodes, bounds, pins, true);
  const inspect = createRouteInspector(
    source,
    graph,
    original,
    measurer,
    refinement,
  );
  const first = alignReturn(graph, diagonal, bounds, "detached");
  const retry = alignReturn(graph, diagonal, bounds, "retry_stable");
  const both = first && alignReturn(graph, first, bounds, "retry_stable");
  const draw = (result) =>
    placeAnnotations(resolveMeasured(source, graph, result, measurer));
  for (const [name, result] of Object.entries({
    original,
    diagonal,
    detached: first,
    retry,
    both,
  })) {
    if (!result) {
      console.log(name, "unavailable");
      continue;
    }
    const raw = draw(result);
    const final = refinement
      ? refine(raw, atWidth(fontTableMeasurer, raw, refinement.widthEm))
      : raw;
    const { hard, crossings, bends: total } = geometryMetrics(source, final);
    const arrowBends = Object.values(final.edges).map((edge) =>
      bends([edge.path]),
    );
    const safe = safeSketch(
      source,
      graph,
      original,
      result,
      measurer,
      refinement,
    );
    console.log(
      name,
      sketchOrder(problem, result.nodes),
      hard,
      crossings,
      total,
      safe,
      arrowBends.join(" "),
      inspect(result).join(",") || "—",
    );
  }
  console.log("Arrows", Object.keys(draw(original).edges).join(" "));
  return draw(retry);
}

console.log(
  "Route / within-rank matches / hard defects / crossings / bends / safe / bends per arrow / arrows with new contacts",
);
const raw = await trace(fontTableMeasurer);
console.log("39 em");
await trace(atWidth(fontTableMeasurer, raw, 39), {
  measurer: fontTableMeasurer,
  widthEm: 39,
});
