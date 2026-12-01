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
import { crossingJoins } from "./pattern-joins.mjs";
import { orderChannels } from "../../dist/layout/route/channel-order.js";
import { crossingAudit } from "./pattern-crossing-audit.mjs";

const [destination = "/tmp/sketch-joins", scope] = process.argv.slice(2);
assert.ok([undefined, "remaining", "independent"].includes(scope));
const initialCases = [
  ["elk", undefined, "3-3"],
  ["elk", 39, "3-3"],
  ["dagre", undefined, "1-3"],
  ["dagre", 39, "1-3"],
  ["dagre", undefined, "4-1"],
  ["dagre", 39, "4-1"],
  ["elk", 39, "2-6"],
  ["dagre", 39, "1-2"],
  ["dagre", 39, "2-6"],
];
const cases =
  scope !== undefined
    ? ["elk", "dagre"].flatMap((name) =>
        [undefined, 39].flatMap((widthEm) =>
          JSON.parse(
            readFileSync(
              `docs/evidence/sketches/patterns/${name}/${widthEm ?? "natural"}/controls.json`,
              "utf8",
            ),
          )
            .filter(
              (r) =>
                r.reason === "route rejected" &&
                (scope === "remaining"
                  ? r.beforeSpacing > 0 && r.afterSpacing > r.beforeSpacing
                  : r.afterSpacing <= r.beforeSpacing),
            )
            .map((r) => [name, widthEm, r.id]),
        ),
      )
    : initialCases;
assert.equal(
  cases.length,
  scope === "remaining" ? 16 : scope === "independent" ? 8 : 9,
);
const totals = [];
for (const [name, widthEm, id] of cases) {
  const width = widthEm ?? "natural";
  const engine = name === "elk" ? elkEngine : dagreEngine;
  const { manual } = bookMaps().find((m) => m.id === id);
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
  const controls = JSON.parse(
    readFileSync(
      `docs/evidence/sketches/patterns/${name}/${width}/controls.json`,
      "utf8",
    ),
  ).find((r) => r.id === id);
  const before = trace.pairs.reduce((sum, p) => sum + p.before.length, 0);
  const after = trace.pairs.reduce((sum, p) => sum + p.after.length, 0);
  assert.equal(before, controls.beforeSpacing);
  assert.equal(after, controls.afterSpacing);
  const opposedChannels = orderChannels(trace.unspaced).flatMap(
    (group, index) => {
      const rules = group.constraints.filter((a) =>
        group.constraints.some(
          (b) =>
            a.before === b.after && a.after === b.before && a.end !== b.end,
        ),
      );
      if (!rules.length) return [];
      return [
        {
          index,
          axis: group.axis,
          coordinate: group.coordinate,
          rules: rules.map((r) => ({
            before: group.segments[r.before].edge,
            after: group.segments[r.after].edge,
            end: r.end,
            at: r.at,
          })),
          runs: group.segments.map((run) => ({
            edge: run.edge,
            segment: run.segment,
            spacedCoordinate:
              result.edges[run.edge].points[run.segment][1 - group.axis],
            terminal:
              run.segment === 0 ||
              run.segment === result.edges[run.edge].points.length - 2,
          })),
        },
      ];
    },
  );
  const paths = [
    ...new Set(opposedChannels.flatMap((g) => g.runs.map((r) => r.edge))),
  ].map((edge) => ({
    edge,
    unspaced: trace.unspaced.find((r) => r.id === edge).points,
    spaced: result.edges[edge].points,
  }));
  const pairs = trace.pairs.map((pair) => ({
    edges: pair.edges,
    before: pair.before,
    crossings: crossingJoins(trace.unspaced, result, pair),
  }));
  const located = pairs.flatMap((p) => p.crossings);
  const counts = new Map();
  for (const pair of pairs)
    for (const crossing of pair.crossings) {
      // One crossing may have several witnesses; count it only once.
      const witness = crossing.witnesses[0];
      if (!witness) continue;
      const key = `${pair.edges.join("/")}/${witness.channel}/${witness.join}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  const row = {
    engine: name,
    width,
    id,
    selected: controls.selected,
    before,
    after,
    locatedAtOppositeJoin: located.filter((p) => p.witnesses.length).length,
    unresolved: located.filter((p) => !p.witnesses.length).length,
    maximumPerPairJoin: Math.max(0, ...counts.values()),
  };
  if (scope !== undefined) {
    const audit = crossingAudit(row, trace, result, pairs);
    totals.push(audit.summary);
    const directory = `${destination}/${name}/${width}`;
    mkdirSync(directory, { recursive: true });
    const text = await format(audit.report, { parser: "markdown" });
    assert.ok(text.split("\n").length <= 500);
    writeFileSync(`${directory}/${id}.md`, text);
    continue;
  }
  totals.push(row);
  const directory = `${destination}/${name}/${width}`;
  mkdirSync(directory, { recursive: true });
  const text = await format(
    JSON.stringify({ ...row, opposedChannels, paths, pairs }),
    {
      parser: "json",
    },
  );
  assert.ok(text.split("\n").length <= 500);
  writeFileSync(`${directory}/${id}.json`, text);
}
const text = await format(JSON.stringify(totals), { parser: "json" });
writeFileSync(`${destination}/summary.json`, text);
console.log(text);
