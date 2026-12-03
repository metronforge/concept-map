// Rebuild first. Check source-system grid statuses against independently prepared rows.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { format } from "prettier";
import { corpus, geometry } from "./corpus.mjs";
import { probes } from "./probes.mjs";
import { sourceEqualities } from "./feasible.mjs";
import { checkGridWitness } from "./grid.mjs";
import { checkGridVariationWitness } from "./grid-variation.mjs";
import { solveMixedGridSystem } from "../../dist/layout/relations/mixed-grid-system.js";
import { checkMixedGridSystem } from "../../dist/layout/relations/check-mixed-grid-system.js";
import { solveMixedSystem } from "../../dist/layout/relations/mixed-system.js";
import { checkMixedResult } from "../../dist/layout/relations/check-mixed-result.js";
import { laneRankRelations } from "../../dist/layout/relations/lane-rank.js";
import { crossRelations } from "../../dist/layout/relations/cross.js";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const destination = resolve(
  process.argv[2] ?? ".cache/mixed-relations/bounded-grid-system",
);
const tally = () => ({ determined: 0, underdetermined: 0, contradictory: 0 });
const summary = {
  maxRowsPerSearch: 10_000,
  maxNodesPerSearch: 10_000,
  systems: 0,
  checkedSourceResults: 0,
  checkedPreparedResults: 0,
  checkedIntegerPoints: 0,
  unchangedRationalProofs: 0,
  statuses: tally(),
  profiles: {},
  undecided: [],
};
const encode = (point) =>
  point.map((v) => [String(v.numerator), String(v.denominator)]);
for await (const { id, problem, resolved } of corpus()) {
  const original = geometry(resolved);
  const profile = id.split("/").slice(0, 2).join("/");
  const counts = (summary.profiles[profile] ??= tally());
  for (const axis of ["rank", "cross"]) {
    const system =
      axis === "rank"
        ? laneRankRelations(problem, original, 16)
        : crossRelations(problem, original.nodes, 16);
    const graph = normalizeRelations(system);
    for (const probe of [
      { name: "base", rows: [] },
      ...probes(problem.nodes),
    ]) {
      const name = `${id}/${axis}-${probe.name}`;
      summary.systems++;
      const result = solveMixedGridSystem(
        system,
        probe.rows,
        summary.maxRowsPerSearch,
        summary.maxNodesPerSearch,
      );
      if (!result) {
        summary.undecided.push(name);
        continue;
      }
      assert(checkMixedGridSystem(system, probe.rows, result), name);
      summary.checkedSourceResults++;
      const rows = [...sourceEqualities(system, graph), ...probe.rows];
      assert(checkMixedResult(graph, rows, result), name);
      summary.checkedPreparedResults++;
      const rational = solveMixedSystem(
        system,
        probe.rows,
        summary.maxRowsPerSearch,
      );
      assert.equal(result.status, rational?.status, name);
      if (result.status === "underdetermined") {
        assert(
          checkGridVariationWitness(graph, rows, result.values.map(encode)),
          name,
        );
        summary.checkedIntegerPoints += 2;
      } else {
        assert.deepEqual(result, rational, name);
        summary.unchangedRationalProofs++;
        if (result.status === "determined") {
          assert(checkGridWitness(graph, rows, encode(result.point)), name);
          summary.checkedIntegerPoints++;
        }
      }
      summary.statuses[result.status]++;
      counts[result.status]++;
    }
  }
}
assert.equal(summary.systems, 396);
assert.equal(summary.checkedSourceResults, summary.systems);
assert.equal(summary.checkedPreparedResults, summary.systems);
assert.equal(summary.checkedIntegerPoints, 686);
assert.equal(summary.unchangedRationalProofs, 55);
assert.deepEqual(summary.undecided, []);
assert.deepEqual(summary.statuses, {
  determined: 4,
  underdetermined: 341,
  contradictory: 51,
});
const text = await format(JSON.stringify(summary), { parser: "json" });
assert(text.split("\n").length <= 501);
mkdirSync(destination, { recursive: true });
writeFileSync(resolve(destination, "summary.json"), text);
console.log(text);
