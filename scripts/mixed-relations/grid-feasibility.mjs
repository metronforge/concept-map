// Rebuild first. Only new integer points are written; older evidence is untouched.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { format } from "prettier";
import { corpus, geometry } from "./corpus.mjs";
import { probes } from "./probes.mjs";
import { classifyMixed } from "./classify.mjs";
import { checkMixedResult } from "./check-classify.mjs";
import { gridWitness, checkGridWitness } from "./grid.mjs";
import { laneRankRelations } from "../../dist/layout/relations/lane-rank.js";
import { crossRelations } from "../../dist/layout/relations/cross.js";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const destination = resolve(process.argv[2] ?? ".cache/mixed-relations/grid");
const summary = {
  probes: 0,
  rationalContradictions: 0,
  existingIntegerPoints: 0,
  addedIntegerPoints: 0,
  gridUndecided: 0,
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
      const point = result.point ?? result.values[0];
      if (checkGridWitness(graph, probe.rows, point)) {
        summary.existingIntegerPoints++;
        continue;
      }
      const proof = gridWitness(graph, probe.rows, point);
      if (!proof) {
        summary.gridUndecided++;
        continue;
      }
      assert(
        checkGridWitness(graph, probe.rows, JSON.parse(JSON.stringify(proof))),
      );
      summary.addedIntegerPoints++;
      await write(`${id}/${axis}-${probe.name}`, {
        id,
        axis,
        probe: probe.name,
        conclusion: "feasible-on-integer-ticks",
        rows: probe.rows,
        variables: graph.variables,
        values: proof,
      });
    }
  }
}
await write("summary", summary);
console.log(JSON.stringify(summary, null, 2));
