// Run after npm run build. Optional output directory permits independent replay.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { format } from "prettier";
import { corpus, geometry } from "./corpus.mjs";
import { probes, auditProbe } from "./probes.mjs";
import { laneRankRelations } from "../../dist/layout/relations/lane-rank.js";
import { crossRelations } from "../../dist/layout/relations/cross.js";
import { solveRelations } from "../../dist/layout/relations/solve.js";
import { checkRelations } from "../../dist/layout/relations/check.js";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";
import { relationBounds } from "../../dist/layout/relations/bounds.js";
import { derivePositions } from "../../dist/layout/relations/derive.js";
import { checkDerivedPositions } from "../../dist/layout/relations/check-derived.js";
import { checkRelationBoundPaths } from "../../dist/layout/relations/check-witness.js";

const destination = resolve(process.argv[2] ?? "docs/evidence/mixed-relations");
async function write(name, data) {
  const file = resolve(destination, `${name}.json`);
  const text = await format(JSON.stringify(data), { parser: "json" });
  assert(text.split("\n").length <= 501, `Evidence exceeds 500 lines: ${name}`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}
const counts = {};
const cases = [];
const probeCounts = {};
let derivedCount = 0;
let missedConflicts = 0;
let lostEqualityDimensions = 0;
for await (const { id, problem, resolved, note } of corpus()) {
  const original = geometry(resolved);
  for (const axis of ["rank", "cross"]) {
    const system =
      axis === "rank"
        ? laneRankRelations(problem, original, 16)
        : crossRelations(problem, original.nodes, 16);
    const solution = solveRelations(system);
    assert(checkRelations(system, solution));
    const graph = normalizeRelations(system);
    const bounds =
      solution.status === "contradictory" ? null : relationBounds(graph);
    if (bounds) assert(checkRelationBoundPaths(graph, bounds));
    const diagnostics = bounds
      ? probes(problem.nodes).map((probe) => auditProbe(system, graph, probe))
      : [];
    const requests =
      bounds && problem.nodes.length >= 2
        ? [
            [1, 2],
            [1, 3],
            [2, 3],
          ].map(([part, parts]) => ({
            id: `$derived.${part}.${parts}`,
            from: problem.nodes[0].id,
            to: problem.nodes[1].id,
            part,
            parts,
          }))
        : [];
    const derived = bounds
      ? derivePositions(solution.placements, requests)
      : [];
    if (bounds)
      assert(checkDerivedPositions(system, solution, requests, derived));
    derivedCount += derived.length;
    for (const p of diagnostics) {
      probeCounts[p.mixedConclusion] =
        (probeCounts[p.mixedConclusion] ?? 0) + 1;
      if (
        p.currentStatus !== "contradictory" &&
        p.mixedConclusion === "contradictory"
      )
        missedConflicts++;
      if (
        p.remainderDimension !== null &&
        p.equalityDimensions[1] !== null &&
        p.remainderDimension > p.equalityDimensions[1]
      )
        lostEqualityDimensions++;
    }
    const key = `${id}/${axis}`;
    const status = bounds
      ? bounds.every((b) => b.determined)
        ? "determined"
        : "underdetermined"
      : "contradictory";
    counts[status] = (counts[status] ?? 0) + 1;
    const report = {
      id,
      axis,
      ...(note ? { note } : {}),
      constraints: problem.constraints,
      variables: system.variables.length,
      relations: system.relations.length,
      status,
      // Tick bounds, not drawing units; origin and lane variables are included.
      bounds: bounds?.map((b) => [b.variable, b.lower, b.upper]),
      ...(bounds ? {} : { cycle: solution.cycle, sum: solution.sum }),
      derived: { requests, placements: derived },
      probes: diagnostics,
    };
    await write(key, report);
    cases.push({
      case: key,
      status,
      probes: diagnostics.length,
      contradictions: diagnostics.filter(
        (p) => p.mixedConclusion === "contradictory",
      ).length,
      missedConflicts: diagnostics.filter(
        (p) =>
          p.mixedConclusion === "contradictory" &&
          p.currentStatus !== "contradictory",
      ).length,
      lostEqualityDimensions: diagnostics.filter(
        (p) =>
          p.remainderDimension !== null &&
          p.equalityDimensions[1] !== null &&
          p.remainderDimension > p.equalityDimensions[1],
      ).length,
    });
  }
}
const summary = {
  cases: cases.length,
  counts,
  probes: cases.reduce((n, row) => n + row.probes, 0),
  derivedPositionsChecked: derivedCount,
  probeCounts,
  missedConflicts,
  lostEqualityDimensions,
  profiles: Object.fromEntries(
    ["book/authored", "book/benchmark", "examples/dagre", "examples/elk"].map(
      (prefix) => {
        const rows = cases.filter((r) => r.case.startsWith(prefix));
        return [
          prefix,
          {
            cases: rows.length,
            probes: rows.reduce((n, r) => n + r.probes, 0),
            contradictions: rows.reduce((n, r) => n + r.contradictions, 0),
            missedConflicts: rows.reduce((n, r) => n + r.missedConflicts, 0),
            lostEqualityDimensions: rows.reduce(
              (n, r) => n + r.lostEqualityDimensions,
              0,
            ),
          },
        ];
      },
    ),
  ),
};
await write("summary", summary);
// One index per corpus profile keeps each evidence file small.
for (const prefix of [
  "book/authored",
  "book/benchmark",
  "examples/dagre",
  "examples/elk",
])
  await write(
    `${prefix}/index`,
    cases.filter((row) => row.case.startsWith(prefix)),
  );
console.log(JSON.stringify(summary, null, 2));
