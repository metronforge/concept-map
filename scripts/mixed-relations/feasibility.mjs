// Run after npm run build; optional output directory supports independent replay.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { format } from "prettier";
import { corpus, geometry } from "./corpus.mjs";
import { probes, auditProbe } from "./probes.mjs";
import { feasibleWitness } from "./feasible.mjs";
import { checkFeasibleWitness } from "./check-feasible.mjs";
import { laneRankRelations } from "../../dist/layout/relations/lane-rank.js";
import { crossRelations } from "../../dist/layout/relations/cross.js";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const destination = resolve(
  process.argv[2] ?? "docs/evidence/mixed-relations/feasibility",
);
async function write(name, data) {
  const file = resolve(destination, `${name}.json`);
  const text = await format(JSON.stringify(data), { parser: "json" });
  assert(text.split("\n").length <= 501, `Evidence exceeds 500 lines: ${name}`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}
const counts = {
  probes: 0,
  contradictory: 0,
  feasible: 0,
  fractionalWitnesses: 0,
  notDecided: 0,
};
const profiles = {};
for await (const { id, problem, resolved } of corpus()) {
  const original = geometry(resolved);
  const profile = id.split("/").slice(0, 2).join("/");
  const totals = (profiles[profile] ??= {
    contradictory: 0,
    feasible: 0,
    notDecided: 0,
  });
  for (const axis of ["rank", "cross"]) {
    const system =
      axis === "rank"
        ? laneRankRelations(problem, original, 16)
        : crossRelations(problem, original.nodes, 16);
    const graph = normalizeRelations(system);
    for (const probe of probes(problem.nodes)) {
      counts.probes++;
      const audit = auditProbe(system, graph, probe);
      const proof = feasibleWitness(system, graph, probe.rows);
      if (audit.mixedConclusion === "contradictory") {
        assert.equal(
          proof,
          null,
          `${id}/${axis}/${probe.name}: conflicting witness`,
        );
        counts.contradictory++;
        totals.contradictory++;
      } else if (proof) {
        assert(
          checkFeasibleWitness(graph, probe.rows, proof),
          `${id}/${axis}/${probe.name}`,
        );
        counts.feasible++;
        totals.feasible++;
        if (proof.some(([, d]) => d !== "1")) counts.fractionalWitnesses++;
        await write(`${id}/${axis}-${probe.name}`, {
          id,
          axis,
          probe: probe.name,
          conclusion: "feasible-over-rationals",
          rows: probe.rows,
          variables: graph.variables,
          values: proof,
        });
      } else {
        counts.notDecided++;
        totals.notDecided++;
      }
    }
  }
}
const summary = { ...counts, profiles };
await write("summary", summary);
console.log(JSON.stringify(summary, null, 2));
