import { bookMaps, sketchSource } from "../comparison/maps.mjs";
import { check, layout, fontTableMeasurer } from "../../dist/layout/index.js";
import { elkEngine } from "../../dist/layout/elk.js";
import { buildProblem, problemGraph } from "../../dist/layout/build-problem.js";
import { placeAnnotations } from "../../dist/layout/stages/placement.js";
import { resolveMeasured } from "../../dist/layout/resolve-measured.js";
import { createRouteInspector } from "../../dist/layout/inspect-routes.js";
import { asPlacer } from "../../dist/layout/legacy.js";
import { place } from "../../dist/layout/place.js";
import {
  sketchPlacements,
  sketchRankPlacement,
} from "../../dist/layout/relations/sketch-placement.js";
import { safeSketch, sketchRoutes } from "../../dist/layout/sketch-route.js";

import { rankRelations } from "../../dist/layout/relations/rank.js";

const separateRanks = process.argv.includes("--disjoint");

function missedPairs(source, resolved) {
  const rank = source.direction === "right" ? 0 : 1;
  const cross = 1 - rank;
  const pins = source.layout.hints.filter((hint) => hint.kind === "pin");
  const pairs = [];
  for (const [i, first] of pins.entries()) {
    for (const second of pins.slice(i + 1)) {
      if (
        first.at[rank] !== second.at[rank] ||
        first.at[cross] === second.at[cross]
      )
        continue;
      const [a, b] =
        first.at[cross] < second.at[cross]
          ? [first.node, second.node]
          : [second.node, first.node];
      const x = resolved.nodes[a].box,
        y = resolved.nodes[b].box;
      const disjoint =
        x[rank] >= y[rank] + y[rank + 2] || y[rank] >= x[rank] + x[rank + 2];
      if (disjoint !== separateRanks) continue;
      const matches = (left, right) =>
        left[cross] + left[cross + 2] / 2 < right[cross] + right[cross + 2] / 2;
      if (!matches(x, y))
        pairs.push({ a, b, matches: (nodes) => matches(nodes[a], nodes[b]) });
    }
  }
  return pairs;
}

// A path of forward gaps rules out putting both boxes on the same rank.
function forwardPath(relations, start, end) {
  const parent = new Map([[start, null]]);
  const queue = [start];
  for (const node of queue) {
    if (node === end) {
      const path = [];
      for (let id = end; id !== null; id = parent.get(id)) path.push(id);
      return path.reverse().join(" → ");
    }
    for (const { from, to } of relations) {
      if (from === node && !parent.has(to)) {
        parent.set(to, from);
        queue.push(to);
      }
    }
  }
}

const groupColumn = separateRanks ? " Grouped rank | Forward path |" : "";
console.log(
  `| Map | First box | Second box |${groupColumn} Matching proposals | Matching routes | Without new contacts | Fewest crossings | Safe routes | Lost at |`,
);
console.log(
  `| --- | --- | --- |${separateRanks ? " --- | --- |" : ""} ---: | ---: | ---: | ---: | ---: | --- |`,
);
for (const { id, manual } of bookMaps()) {
  const source = sketchSource(manual);
  const pairs = missedPairs(source, await layout(source, elkEngine));
  if (!pairs.length) continue;
  const problem = buildProblem(source, fontTableMeasurer.measure);
  const graph = problemGraph(problem);
  const outcome = await place(problem, asPlacer(elkEngine));
  if (outcome.kind !== "placed") throw new Error(id + ": " + outcome.kind);
  const original = outcome.result;
  const grouped = separateRanks && sketchRankPlacement(problem, original, true);
  const rank = source.direction === "right" ? 0 : 1;
  const forward = separateRanks
    ? rankRelations(problem, original.nodes, 64, 0).relations.filter((r) =>
        r.id.startsWith("edges."),
      )
    : [];
  const proposals = sketchPlacements(problem, original).filter(Boolean);
  const routes = proposals
    .flatMap((nodes) => sketchRoutes(problem, graph, original, nodes))
    .filter(Boolean);
  const inspect = createRouteInspector(
    source,
    graph,
    original,
    fontTableMeasurer,
  );
  const clear = routes.filter((route) => !inspect(route).length);
  const crossings = new Map(
    clear.map((route) => {
      const drawing = placeAnnotations(
        resolveMeasured(source, graph, route, fontTableMeasurer),
      );
      return [route, check(source, drawing).crossings.count];
    }),
  );
  const safe = clear.filter((route) =>
    safeSketch(source, graph, original, route, fontTableMeasurer),
  );
  for (const { a, b, matches } of pairs) {
    const proposed = proposals.filter(matches).length;
    const routed = routes.filter((route) => matches(route.nodes)).length;
    const matchingClear = clear.filter((route) => matches(route.nodes));
    const minimum = matchingClear.length
      ? Math.min(...matchingClear.map((route) => crossings.get(route)))
      : "—";
    const safeCount = safe.filter((route) => matches(route.nodes)).length;
    const stage = safeCount
      ? "Acceptance (ranking)"
      : routed
        ? "Acceptance (safety)"
        : proposed
          ? "Routing"
          : "Proposal";
    const alignment = grouped
      ? grouped[a][rank] === grouped[b][rank]
        ? "Aligned"
        : "Apart"
      : "No proposal";
    const groupCell = separateRanks
      ? ` ${alignment} | ${forwardPath(forward, a, b) ?? forwardPath(forward, b, a) ?? "—"} |`
      : "";
    console.log(
      `| ${id} | ${a} | ${b} |${groupCell} ${proposed} | ${routed} | ${matchingClear.length} | ${minimum} | ${safeCount} | ${stage} |`,
    );
  }
}
