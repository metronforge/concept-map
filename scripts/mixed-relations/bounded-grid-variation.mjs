// Rebuild first. Check bounded distinct integer pairs against the offline reference.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { format } from "prettier";
import { corpus, geometry } from "./corpus.mjs";
import { probes } from "./probes.mjs";
import { gridWitness } from "./grid.mjs";
import { checkGridVariationWitness } from "./grid-variation.mjs";
import { sourceEqualities } from "./feasible.mjs";
import { solveMixedSystem } from "../../dist/layout/relations/mixed-system.js";
import { checkMixedSystem } from "../../dist/layout/relations/check-mixed-system.js";
import { nearbyMixedGrid } from "../../dist/layout/relations/mixed-grid.js";
import { checkMixedGridVariation } from "../../dist/layout/relations/check-mixed-grid.js";
import { laneRankRelations } from "../../dist/layout/relations/lane-rank.js";
import { crossRelations } from "../../dist/layout/relations/cross.js";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const destination = resolve(
  process.argv[2] ?? ".cache/mixed-relations/bounded-grid-variation",
);
const summary = {
  maxRowsPerSearch: 10_000,
  maxNodesPerSearch: 10_000,
  systems: 0,
  rationalContradictions: 0,
  rationalDetermined: 0,
  existingPairs: 0,
  constructedPairs: 0,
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
      if (result.status === "determined") {
        summary.rationalDetermined++;
        continue;
      }
      if (checkMixedGridVariation(graph, rows, result.values)) {
        assert(
          checkGridVariationWitness(graph, rows, result.values.map(encode)),
        );
        summary.existingPairs++;
        summary.checked++;
        continue;
      }
      const cap = summary.maxNodesPerSearch;
      const first = nearbyMixedGrid(graph, rows, result.values[0], cap);
      const second =
        first &&
        (nearbyMixedGrid(graph, rows, result.values[1], cap, first) ??
          nearbyMixedGrid(graph, rows, first, cap, first));
      if (!second) {
        summary.undecided.push(`${id}/${axis}-${probe.name}`);
        continue;
      }
      const proof = [first, second];
      assert(checkMixedGridVariation(graph, rows, proof));
      assert(checkGridVariationWitness(graph, rows, proof.map(encode)));
      const referenceFirst = gridWitness(graph, rows, encode(result.values[0]));
      const referenceSecond =
        referenceFirst &&
        (gridWitness(graph, rows, encode(result.values[1]), referenceFirst) ??
          gridWitness(graph, rows, referenceFirst, referenceFirst));
      assert.deepEqual(proof.map(encode), [referenceFirst, referenceSecond]);
      summary.identicalToOffline++;
      summary.constructedPairs++;
      summary.checked++;
    }
  }
}
assert.equal(summary.systems, 396);
assert.equal(summary.rationalContradictions, 51);
assert.equal(summary.rationalDetermined, 4);
assert.equal(summary.checked, 341);
assert.equal(summary.identicalToOffline, summary.constructedPairs);
assert.deepEqual(summary.undecided, []);
const text = await format(JSON.stringify(summary), { parser: "json" });
mkdirSync(destination, { recursive: true });
writeFileSync(resolve(destination, "summary.json"), text);
console.log(text);
