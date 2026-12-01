import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { format } from "prettier";
import { fontTableMeasurer as measurer } from "../../dist/layout/measure.js";
import { elkEngine } from "../../dist/layout/elk.js";
import { dagreEngine } from "../../dist/layout/dagre.js";
import { resolveExistingAtWidth } from "../../dist/layout/layout.js";
import { problemGraph } from "../../dist/layout/build-problem.js";
import { jointSketchPlacement } from "../../dist/layout/relations/joint-placement.js";
import { routeJointSketch } from "../../dist/layout/route/joint-route.js";
import { routeBounds } from "../../dist/layout/route/channel-layout.js";
import { bookMaps, sketchSource } from "../comparison/maps.mjs";
import { patternRoutes } from "./pattern-routes.mjs";
import { intermediateLanes, laneSegments } from "./pattern-lanes.mjs";
import { table } from "./pattern-report.mjs";

const [destination = "/tmp/sketch-lanes"] = process.argv.slice(2);
// Check strict interior semantics, reversal, corner contact and repeated visits.
const box = [10, 10, 10, 10];
for (const points of [
  [
    [0, 15],
    [30, 15],
  ],
  [
    [15, 0],
    [15, 30],
  ],
]) {
  assert.deepEqual(laneSegments(points, box), [0]);
  assert.deepEqual(laneSegments([...points].reverse(), box), [0]);
}
assert.deepEqual(
  laneSegments(
    [
      [0, 10],
      [30, 10],
    ],
    box,
  ),
  [],
);
assert.deepEqual(
  laneSegments(
    [
      [0, 0],
      [10, 0],
      [10, 10],
    ],
    box,
  ),
  [],
);
assert.deepEqual(
  laneSegments(
    [
      [0, 15],
      [30, 15],
      [0, 15],
    ],
    box,
  ),
  [0, 1],
);
assert.deepEqual(
  intermediateLanes(
    { nodes: { a: { lane: "start" }, b: { lane: "end" } } },
    { start: box, end: box, middle: box },
    { from: "a", to: "b" },
    [
      [0, 15],
      [30, 15],
    ],
  ),
  [{ lane: "middle", segments: [0] }],
);

async function save(path, value, parser) {
  const text = await format(value, { parser });
  assert.ok(text.split("\n").length <= 500, path);
  mkdirSync(`${destination}/${path.split("/").slice(0, -1).join("/")}`, {
    recursive: true,
  });
  writeFileSync(`${destination}/${path}`, text);
}

for (const [name, engine] of [
  ["elk", elkEngine],
  ["dagre", dagreEngine],
]) {
  for (const widthEm of [undefined, 39]) {
    const width = widthEm ?? "natural";
    const controls = JSON.parse(
      readFileSync(
        `docs/evidence/sketches/patterns/${name}/${width}/controls.json`,
        "utf8",
      ),
    );
    const rows = [];
    const report = [`# Intermediate lanes: ${name}, ${width}`, ""];
    for (const { id, manual } of bookMaps()) {
      const source = sketchSource(manual);
      const existing = await resolveExistingAtWidth(source, engine, measurer, {
        widthEm,
      });
      const { problem, original } = existing.sketch;
      const placement = jointSketchPlacement(problem, original);
      assert.ok(placement);
      const graph = problemGraph(problem);
      const result = routeJointSketch(
        graph,
        original,
        placement.nodes,
        routeBounds(placement.nodes),
        problem.constraints,
      );
      assert.ok(result);
      const trace = patternRoutes(graph, problem, original, placement, result);
      const control = controls.find((r) => r.id === id);
      assert.equal(
        trace.pairs.reduce((s, p) => s + p.before.length, 0),
        control.beforeSpacing,
      );
      assert.equal(
        trace.pairs.reduce((s, p) => s + p.after.length, 0),
        control.afterSpacing,
      );
      const arrows = Object.entries(source.edges).map(([edge, e]) => {
        const unspaced = trace.unspaced.find((r) => r.id === edge).points;
        const spaced = result.edges[edge].points;
        return {
          edge,
          endpoints: [
            source.nodes[e.from]?.lane ?? null,
            source.nodes[e.to]?.lane ?? null,
          ],
          before: intermediateLanes(source, result.lanes, e, unspaced),
          after: intermediateLanes(source, result.lanes, e, spaced),
        };
      });
      rows.push({
        id,
        selected: control.selected,
        reason: control.reason,
        beforeArrows: arrows.filter((a) => a.before.length).length,
        afterArrows: arrows.filter((a) => a.after.length).length,
        beforeLaneVisits: arrows.reduce((s, a) => s + a.before.length, 0),
        afterLaneVisits: arrows.reduce((s, a) => s + a.after.length, 0),
        crossingPairsWithTraversal: trace.pairs.filter(
          (p) =>
            p.after.length &&
            p.edges.some(
              (edge) => arrows.find((a) => a.edge === edge).after.length,
            ),
        ).length,
      });
      report.push(
        `## ${id}`,
        "",
        `Lane rectangles: ${JSON.stringify(result.lanes)}.`,
        "",
        ...table(
          [
            "Arrow",
            "Endpoint lanes",
            "Unspaced intermediate lanes/segments",
            "Spaced intermediate lanes/segments",
          ],
          arrows.map((a) => [
            a.edge,
            JSON.stringify(a.endpoints),
            JSON.stringify(a.before),
            JSON.stringify(a.after),
          ]),
        ),
      );
    }
    await save(`${name}/${width}.md`, report.join("\n"), "markdown");
    await save(`${name}/${width}.json`, JSON.stringify(rows), "json");
    console.log(
      JSON.stringify({
        engine: name,
        width,
        cases: rows.length,
        traversingCases: rows.filter((r) => r.afterArrows).length,
        arrows: rows.reduce((s, r) => s + r.afterArrows, 0),
      }),
    );
  }
}
