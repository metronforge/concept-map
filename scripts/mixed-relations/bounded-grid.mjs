// Rebuild first. Compare bounded typed grid search with the offline reference.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { format } from "prettier";
import { corpus, geometry } from "./corpus.mjs";
import { probes } from "./probes.mjs";
import { gridWitness, checkGridWitness } from "./grid.mjs";
import { sourceEqualities } from "./feasible.mjs";
import { solveMixedSystem } from "../../dist/layout/relations/mixed-system.js";
import { checkMixedSystem } from "../../dist/layout/relations/check-mixed-system.js";
import { nearbyMixedGrid } from "../../dist/layout/relations/mixed-grid.js";
import { checkMixedGrid } from "../../dist/layout/relations/check-mixed-grid.js";
import { laneRankRelations } from "../../dist/layout/relations/lane-rank.js";
import { crossRelations } from "../../dist/layout/relations/cross.js";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const destination = resolve(
  process.argv[2] ?? ".cache/mixed-relations/bounded-grid",
);
const summary = {
  maxRowsPerSearch: 10_000,
  maxNodesPerSearch: 10_000,
  systems: 0,
  rationalContradictions: 0,
  alreadyIntegral: 0,
  constructed: 0,
  checked: 0,
  identicalToOffline: 0,
  undecided: [],
};
const encode = (point) =>
  point.map((v) => [String(v.numerator), String(v.denominator)]);
for await (const { id, problem, resolved } of corpus()) {
  const original = geometry(resolved);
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
      summary.systems++;
      const result = solveMixedSystem(
        system,
        probe.rows,
        summary.maxRowsPerSearch,
      );
      assert(result && checkMixedSystem(system, probe.rows, result));
      if (result.status === "contradictory") {
        summary.rationalContradictions++;
        continue;
      }
      // Retain the independently prepared source equality reference.
      const rows = [...sourceEqualities(system, graph), ...probe.rows];
      const point = result.point ?? result.values[0];
      const proof = nearbyMixedGrid(
        graph,
        rows,
        point,
        summary.maxNodesPerSearch,
      );
      if (!proof) {
        summary.undecided.push(`${id}/${axis}-${probe.name}`);
        continue;
      }
      summary[
        checkMixedGrid(graph, rows, point) ? "alreadyIntegral" : "constructed"
      ]++;
      assert(checkMixedGrid(graph, rows, proof));
      assert(checkGridWitness(graph, rows, encode(proof)));
      summary.checked++;
      assert.deepEqual(encode(proof), gridWitness(graph, rows, encode(point)));
      summary.identicalToOffline++;
    }
  }
}
assert.equal(summary.systems, 396);
assert.equal(summary.rationalContradictions, 51);
assert.equal(summary.checked, 345);
assert.equal(summary.identicalToOffline, summary.checked);
assert.deepEqual(summary.undecided, []);
const text = await format(JSON.stringify(summary), { parser: "json" });
mkdirSync(destination, { recursive: true });
writeFileSync(resolve(destination, "summary.json"), text);
console.log(text);
