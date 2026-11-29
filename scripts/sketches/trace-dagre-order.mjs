import { bookMaps, sketchSource } from "../comparison/maps.mjs";
import {
  bends as arrowBends,
  geometryMetrics,
} from "../comparison/metrics.mjs";
import {
  routeBounds,
  routeLayout,
} from "../../dist/layout/route/channel-layout.js";
import { check, fontTableMeasurer, layout } from "../../dist/layout/index.js";
import { dagreEngine } from "../../dist/layout/dagre.js";
import { buildProblem, problemGraph } from "../../dist/layout/build-problem.js";
import { createRouteInspector } from "../../dist/layout/inspect-routes.js";
import { asPlacer } from "../../dist/layout/legacy.js";
import { place } from "../../dist/layout/place.js";
import { sketchPlacements } from "../../dist/layout/relations/sketch-placement.js";
import { resolveMeasured } from "../../dist/layout/resolve-measured.js";
import { placeAnnotations } from "../../dist/layout/stages/placement.js";
import { sketchOrder } from "../../dist/layout/sketch-agreement.js";
import { resolvedBends } from "../../dist/layout/sketch-bends.js";
import { safeSketch, sketchRoutes } from "../../dist/layout/sketch-route.js";

// Reroute a single arrow while keeping the proposed box positions and all
// other arrow paths. Keep the first maximum saving in graph and side order.
function shorterRoute(graph, current, measure, safe) {
  const sides = ["top", "right", "bottom", "left"];
  const bounds = routeBounds(current.nodes);
  let best = measure(current);
  let choice;
  for (const edge of graph.edges) {
    for (const from of sides) {
      for (const to of sides) {
        const route = routeLayout(
          { ...graph, edges: [edge] },
          current,
          current.nodes,
          bounds,
          { [edge.id]: { from, to } },
        );
        if (!route) continue;
        const count = measure(route);
        if (count < best && safe(current, route)) {
          best = count;
          choice = { route, arrow: edge.id, from, to };
        }
      }
    }
  }
  return choice;
}

function traceBends(source, graph, original, proposal, resolve, safe) {
  const measure = (route) => resolvedBends(resolve(route));
  const engine = resolve(original);
  const placed = resolve(proposal);
  console.log("Arrow / engine bends / proposed bends");
  for (const [id, edge] of Object.entries(placed.edges))
    console.log(
      id,
      arrowBends([engine.edges[id].path]),
      arrowBends([edge.path]),
    );

  const report = (name, route) => {
    const { bends, hard, crossings } = geometryMetrics(
      source,
      placeAnnotations(resolve(route)),
    );
    console.log(name, bends, hard, crossings);
  };
  console.log("Route / bends / hard defects / crossings");
  report("engine", original);
  report("proposed", proposal);
  let current = proposal;
  while (measure(current) > measure(original)) {
    const choice = shorterRoute(graph, current, measure, safe);
    if (!choice) break;
    current = choice.route;
    report([choice.arrow, choice.from, choice.to].join(" "), current);
  }
}

// Include the original placement at every stage, as routeSketch can keep it.
async function trace(manual, traceTurns = false) {
  const source = sketchSource(manual);
  const problem = buildProblem(source, fontTableMeasurer.measure);
  const graph = problemGraph(problem);
  const outcome = await place(problem, asPlacer(dagreEngine));
  if (outcome.kind !== "placed") throw new Error(outcome.kind);
  const original = outcome.result;
  const proposals = sketchPlacements(problem, original).filter(Boolean);
  const routes = proposals.flatMap((nodes) =>
    sketchRoutes(problem, graph, original, nodes).filter(Boolean),
  );
  const inspect = createRouteInspector(
    source,
    graph,
    original,
    fontTableMeasurer,
  );
  const clear = routes.filter((route) => !inspect(route).length);
  const resolve = (result) =>
    resolveMeasured(source, graph, result, fontTableMeasurer);
  const crossings = (result) =>
    check(source, placeAnnotations(resolve(result))).crossings.count;
  const originalCrossings = crossings(original);
  const uncrossed = clear.filter(
    (route) => crossings(route) <= originalCrossings,
  );
  const safe = uncrossed.filter((route) =>
    safeSketch(source, graph, original, route, fontTableMeasurer),
  );
  const bends = (result) => resolvedBends(resolve(result));
  const cap = bends(original);
  const withinCap = safe.filter((route) => bends(route) <= cap);
  const order = (nodes) => sketchOrder(problem, nodes);
  const start = order(original.nodes);
  const bestRoute = (candidates) =>
    Math.max(start, ...candidates.map((route) => order(route.nodes)));
  const drawing = await layout(source, dagreEngine);
  const accepted = order(
    Object.fromEntries(
      Object.entries(drawing.nodes).map(([id, node]) => [id, node.box]),
    ),
  );
  const gains = safe.filter((route) => order(route.nodes) > accepted);
  if (traceTurns && gains.length) {
    const cheapest = gains.reduce((best, route) =>
      bends(route) < bends(best) ? route : best,
    );
    console.log(
      "Within-rank matches, accepted and proposed",
      accepted,
      order(cheapest.nodes),
    );
    traceBends(source, graph, original, cheapest, resolve, (base, route) =>
      [original, base].every((reference) =>
        safeSketch(source, graph, reference, route, fontTableMeasurer),
      ),
    );
  }
  const extraBends = gains.length ? Math.min(...gains.map(bends)) - cap : "—";
  const counts = [
    start,
    Math.max(start, ...proposals.map(order)),
    bestRoute(routes),
    bestRoute(clear),
    bestRoute(uncrossed),
    bestRoute(safe),
    bestRoute(withinCap),
    accepted,
  ];
  return { counts, extraBends };
}

if (process.argv.includes("--bends")) {
  for (const { id, manual } of bookMaps()) {
    if (id !== "4-3" && id !== "6-1") continue;
    console.log(id);
    await trace(manual, true);
  }
} else {
  console.log(
    "| Map | Engine | Proposed | Routed | No new contacts | No extra crossings | Safe | Within bend cap | Accepted | Extra bends for a gain |",
  );
  console.log(
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  );
  const totals = [];
  for (const { id, manual } of bookMaps()) {
    const { counts, extraBends } = await trace(manual);
    counts.forEach((count, i) => {
      totals[i] = (totals[i] ?? 0) + count;
    });
    console.log(`| ${id} | ${counts.join(" | ")} | ${extraBends} |`);
  }
  console.log(`| Total | ${totals.join(" | ")} | — |`);
}
