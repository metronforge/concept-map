// Rebuild first. Check the source-system boundary against the earlier assembly.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { format } from "prettier";
import { corpus, geometry } from "./corpus.mjs";
import { probes } from "./probes.mjs";
import { sourceEqualities } from "./feasible.mjs";
import { solveMixedSystem } from "../../dist/layout/relations/mixed-system.js";
import { checkMixedSystem } from "../../dist/layout/relations/check-mixed-system.js";
import { classifyMixed } from "../../dist/layout/relations/mixed-classify.js";
import { laneRankRelations } from "../../dist/layout/relations/lane-rank.js";
import { crossRelations } from "../../dist/layout/relations/cross.js";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const destination = resolve(
  process.argv[2] ?? ".cache/mixed-relations/bounded-system",
);
const summary = {
  maxRowsPerSearch: 10_000,
  systems: 0,
  checked: 0,
  identicalProofs: 0,
  statuses: { determined: 0, underdetermined: 0, contradictory: 0 },
};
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
      assert(result, `${id}/${axis}-${probe.name}: no conclusion`);
      assert(checkMixedSystem(system, probe.rows, result));
      summary.checked++;
      // The earlier JS preparation is an independent conversion reference.
      const reference = classifyMixed(
        graph,
        [...sourceEqualities(system, graph), ...probe.rows],
        summary.maxRowsPerSearch,
      );
      assert.deepEqual(result, reference, `${id}/${axis}-${probe.name}`);
      summary.identicalProofs++;
      summary.statuses[result.status]++;
    }
  }
}
assert.equal(summary.systems, 396);
assert.equal(summary.checked, summary.systems);
assert.equal(summary.identicalProofs, summary.systems);
assert.deepEqual(summary.statuses, {
  determined: 4,
  underdetermined: 341,
  contradictory: 51,
});
const text = await format(JSON.stringify(summary), { parser: "json" });
mkdirSync(destination, { recursive: true });
writeFileSync(resolve(destination, "summary.json"), text);
console.log(text);
