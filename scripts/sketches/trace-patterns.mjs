import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { format } from "prettier";
import { fontTableMeasurer as measurer } from "../../dist/layout/measure.js";
import { elkEngine } from "../../dist/layout/elk.js";
import { dagreEngine } from "../../dist/layout/dagre.js";
import { resolveExistingAtWidth } from "../../dist/layout/layout.js";
import { selectSketch } from "../../dist/layout/select-sketch.js";
import { resolvedBends } from "../../dist/layout/sketch-bends.js";
import { problemGraph } from "../../dist/layout/build-problem.js";
import { jointSketchPlacement } from "../../dist/layout/relations/joint-placement.js";
import { routeJointSketch } from "../../dist/layout/route/joint-route.js";
import { routeBounds } from "../../dist/layout/route/channel-layout.js";
import { resolveJointSketch } from "../../dist/layout/resolve-joint-sketch.js";
import { check } from "../../dist/layout/stages/report.js";
import { bookMaps, sketchSource } from "../comparison/maps.mjs";
import { traceProposal } from "./selection-proposal.mjs";
import { patternRoutes } from "./pattern-routes.mjs";
import { caseReport, catalogueReport } from "./pattern-report.mjs";
import { patternGroups } from "./pattern-groups.mjs";

const [destination = "docs/evidence/sketches/patterns"] = process.argv.slice(2);
const rows = [];
const n = (value) => Number(value.toFixed(2));
async function save(path, lines) {
  mkdirSync(`${destination}/${path.split("/").slice(0, -1).join("/")}`, {
    recursive: true,
  });
  const text = await format(lines.join("\n"), { parser: "markdown" });
  assert.ok(
    text.split("\n").length <= 500,
    `${path}: evidence exceeds 500 lines`,
  );
  writeFileSync(`${destination}/${path}`, text);
}

for (const [name, engine] of [
  ["elk", elkEngine],
  ["dagre", dagreEngine],
]) {
  for (const widthEm of [undefined, 39])
    for (const { id, manual } of bookMaps()) {
      const source = sketchSource(manual);
      const existing = await resolveExistingAtWidth(source, engine, measurer, {
        widthEm,
      });
      assert.ok(existing.sketch);
      const { problem, original } = existing.sketch;
      const { choice } = selectSketch(
        source,
        problem,
        original,
        existing.resolved,
        measurer,
        {
          widthEm,
          maxBends:
            widthEm === undefined
              ? resolvedBends(existing.resolved)
              : undefined,
        },
      );
      const rejection = traceProposal(source, problem, original, widthEm);
      assert.equal(rejection !== null, choice.reason === "proposal-rejected");
      const placement = jointSketchPlacement(problem, original);
      assert.ok(placement, `${name}/${id}: add a placement-refusal trace`);
      const graph = problemGraph(problem);
      const result = routeJointSketch(
        graph,
        original,
        placement.nodes,
        routeBounds(placement.nodes),
        problem.constraints,
      );
      assert.ok(result, `${name}/${id}: add an incomplete-route trace`);
      const trace = patternRoutes(graph, problem, original, placement, result);
      const fallback = resolveJointSketch(
        source,
        graph,
        original,
        measurer,
        widthEm,
      );
      const proposed = resolveJointSketch(
        source,
        graph,
        result,
        measurer,
        widthEm,
      );
      const rawBefore = check(source, fallback).crossings.count;
      const rawAfter = check(source, proposed).crossings.count;
      const edges = Object.entries(source.edges);
      const degrees = (node) => [
        edges.filter(([, e]) => e.to === node).length,
        edges.filter(([, e]) => e.from === node).length,
      ];
      const moves = Object.entries(result.nodes).map(([node, box]) => ({
        node,
        before: original.nodes[node],
        after: box,
        distance: Math.hypot(
          box[0] - original.nodes[node][0],
          box[1] - original.nodes[node][1],
        ),
      }));
      const returns = problem.constraints
        .filter((c) => c.kind === "free")
        .map((c) => c.edge);
      const beforeSpacing = trace.pairs.reduce(
        (s, p) => s + p.before.length,
        0,
      );
      const afterSpacing = trace.pairs.reduce((s, p) => s + p.after.length, 0);
      const row = {
        engine: name,
        width: widthEm ?? "natural",
        id,
        reason: rejection?.reason ?? choice.reason,
        selected: choice.variant === "joint",
        rawBefore,
        rawAfter,
        beforeSpacing,
        afterSpacing,
        returns: returns.length,
        labelled: edges.filter(([, e]) => e.label).length,
        laneChanges: edges.filter(
          ([, e]) => source.nodes[e.from]?.lane !== source.nodes[e.to]?.lane,
        ).length,
        fan: Object.keys(source.nodes).some((node) =>
          degrees(node).some((d) => d > 1),
        ),
        opposite: trace.channels.some((c) => c.oppositePairs.length),
        maxMove: n(Math.max(...moves.map((m) => m.distance))),
        channels: trace.channels.length,
      };
      rows.push(row);
      if (
        row.selected &&
        rawAfter <= rawBefore &&
        afterSpacing <= beforeSpacing
      )
        continue;
      const detail =
        rejection?.detail ??
        (choice.measures.length ? choice.measures : ["pinDistance", "bends"])
          .map(
            (key) =>
              `${key}: ${n(choice.existing[key])} → ${n(choice.joint[key])}`,
          )
          .join("; ");
      await save(
        `${name}/${row.width}/${id}.md`,
        caseReport({
          name,
          id,
          row,
          choice,
          detail,
          rawBefore,
          rawAfter,
          beforeSpacing,
          afterSpacing,
          moves,
          degrees,
          source,
          edges,
          returns,
          trace,
          result,
        }),
      );
    }
}
assert.equal(rows.length, 92);
await save("catalogue.md", catalogueReport(rows));
await save("patterns.md", patternGroups(rows));
// Machine-readable controls for reproducible grouping, one short report per run.
for (const engine of ["elk", "dagre"])
  for (const width of ["natural", 39]) {
    const group = rows.filter((r) => r.engine === engine && r.width === width);
    const path = `${engine}/${width}/controls.json`;
    const text = await format(JSON.stringify(group), { parser: "json" });
    assert.ok(text.split("\n").length <= 500);
    mkdirSync(`${destination}/${engine}/${width}`, { recursive: true });
    writeFileSync(`${destination}/${path}`, text);
  }
console.log(
  JSON.stringify({
    cases: rows.filter(
      (r) =>
        !r.selected ||
        r.rawAfter > r.rawBefore ||
        r.afterSpacing > r.beforeSpacing,
    ).length,
    controls: rows.length,
  }),
);
