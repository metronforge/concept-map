// Rebuild first. Record only pairs not already integral in the rational reports.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { format } from "prettier";
import { corpus, geometry } from "./corpus.mjs";
import { probes } from "./probes.mjs";
import { classifyMixed } from "./classify.mjs";
import { checkMixedResult } from "./check-classify.mjs";
import { gridWitness } from "./grid.mjs";
import { checkGridVariationWitness } from "./grid-variation.mjs";
import { laneRankRelations } from "../../dist/layout/relations/lane-rank.js";
import { crossRelations } from "../../dist/layout/relations/cross.js";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const destination = resolve(
  process.argv[2] ?? ".cache/mixed-relations/grid-variations",
);
const summary = {
  probes: 0,
  rationalContradictions: 0,
  existingGridPairs: 0,
  addedGridPairs: 0,
  gridVariationUndecided: 0,
};
async function write(name, data) {
  const file = resolve(destination, `${name}.json`);
  const text = await format(JSON.stringify(data), { parser: "json" });
  assert(text.split("\n").length <= 501);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}
for await (const { id, problem, resolved } of corpus()) {
  const original = geometry(resolved);
  for (const axis of ["rank", "cross"]) {
    const system =
      axis === "rank"
        ? laneRankRelations(problem, original, 16)
        : crossRelations(problem, original.nodes, 16);
    const graph = normalizeRelations(system);
    for (const probe of probes(problem.nodes)) {
      summary.probes++;
      const result = classifyMixed(system, probe.rows);
      assert(checkMixedResult(system, probe.rows, result));
      if (result.status === "contradictory") {
        summary.rationalContradictions++;
        continue;
      }
      if (checkGridVariationWitness(graph, probe.rows, result.values)) {
        summary.existingGridPairs++;
        continue;
      }
      const first = gridWitness(
        graph,
        probe.rows,
        result.point ?? result.values[0],
      );
      const second =
        first &&
        (gridWitness(graph, probe.rows, result.values?.[1] ?? first, first) ??
          gridWitness(graph, probe.rows, first, first));
      if (!second) {
        summary.gridVariationUndecided++;
        continue;
      }
      const values = JSON.parse(JSON.stringify([first, second]));
      assert(checkGridVariationWitness(graph, probe.rows, values));
      summary.addedGridPairs++;
      await write(`${id}/${axis}-${probe.name}`, {
        id,
        axis,
        probe: probe.name,
        conclusion: "two-distinct-integer-tick-solutions",
        rows: probe.rows,
        variables: graph.variables,
        values,
      });
    }
  }
}
await write("summary", summary);
console.log(JSON.stringify(summary, null, 2));
