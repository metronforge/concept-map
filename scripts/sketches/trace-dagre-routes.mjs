import { bookMaps, sketchSource } from "../comparison/maps.mjs";
import { geometryMetrics } from "../comparison/metrics.mjs";
import { fontTableMeasurer, refine } from "../../dist/layout/index.js";
import { dagreEngine } from "../../dist/layout/dagre.js";
import { buildProblem, problemGraph } from "../../dist/layout/build-problem.js";
import { asPlacer } from "../../dist/layout/legacy.js";
import { place } from "../../dist/layout/place.js";
import { sketchPlacements } from "../../dist/layout/relations/sketch-placement.js";
import { routeLayout } from "../../dist/layout/route/channel-layout.js";
import { sketchOrder } from "../../dist/layout/sketch-agreement.js";
import { safeSketch, sketchRoutes } from "../../dist/layout/sketch-route.js";
import { resolveMeasured } from "../../dist/layout/resolve-measured.js";
import { placeAnnotations } from "../../dist/layout/stages/placement.js";
import { atWidth } from "../../dist/layout/width.js";

const source = sketchSource(bookMaps().find(({ id }) => id === "4-4").manual);

async function trace(measurer, refinement) {
  const problem = buildProblem(source, measurer.measure);
  const graph = problemGraph(problem);
  const outcome = await place(problem, asPlacer(dagreEngine));
  if (outcome.kind !== "placed") throw new Error(outcome.kind);
  const original = outcome.result;
  const draw = (result) =>
    placeAnnotations(resolveMeasured(source, graph, result, measurer));
  function report(name, result) {
    if (!result) {
      console.log(name, "no route");
      return;
    }
    const drawing = draw(result);
    const final = refinement
      ? refine(
          drawing,
          atWidth(refinement.measurer, drawing, refinement.widthEm),
        )
      : drawing;
    const { hard, crossings, bends } = geometryMetrics(source, final);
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
      bends,
      safe,
    );
  }

  report("Original", original);
  if (!refinement) {
    report(
      "Original, all arrows",
      sketchRoutes(problem, graph, original, original.nodes)[1],
    );
    for (const [i, nodes] of sketchPlacements(problem, original).entries()) {
      const routes = sketchRoutes(problem, graph, original, nodes);
      for (const [j, route] of routes.entries())
        report(
          `Placement ${i + 1}, ${["moved", "all", "new sides"][j]}`,
          route,
        );
    }
  }

  // Control: change just the ports of an arrow that crosses two boxes.
  const edge = graph.edges.find(({ id }) => id === "dispatch_fresh");
  const bounds = [0, 1].map(
    (axis) =>
      Math.max(
        ...Object.values(original.nodes).map(
          (box) => box[axis] + box[axis + 2],
        ),
      ) + 20,
  );
  const probe = routeLayout(
    { ...graph, edges: [edge] },
    original,
    original.nodes,
    bounds,
    {
      [edge.id]: { from: "right", to: "right" },
    },
  );
  if (!probe) throw new Error("No route for the single-arrow control");
  report("One arrow, right ports", probe);
  return draw(probe);
}

console.log(
  "Route / within-rank matches / hard defects / crossings / bends / passes safety",
);
const firstPass = await trace(fontTableMeasurer);
console.log("39 em");
await trace(atWidth(fontTableMeasurer, firstPass, 39), {
  measurer: fontTableMeasurer,
  widthEm: 39,
});
