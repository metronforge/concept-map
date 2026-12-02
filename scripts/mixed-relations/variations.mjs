// Run after npm run build; optional destination supports independent replay.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { format } from "prettier";
import { corpus, geometry } from "./corpus.mjs";
import { probes } from "./probes.mjs";
import { feasibleWitness } from "./feasible.mjs";
import { checkFeasibleWitness } from "./check-feasible.mjs";
import { variationWitness } from "./variation.mjs";
import { checkVariationWitness } from "./check-variation.mjs";
import { certificate, checkCertificate } from "./certificate.mjs";
import { projectionCertificate } from "./project-certificate.mjs";
import { laneRankRelations } from "../../dist/layout/relations/lane-rank.js";
import { crossRelations } from "../../dist/layout/relations/cross.js";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const destination = resolve(
  process.argv[2] ?? "docs/evidence/mixed-relations/variations",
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
  underdetermined: 0,
  uniquenessNotDecided: 0,
};
const profiles = {};
const unresolved = [];
for await (const { id, problem, resolved } of corpus()) {
  const original = geometry(resolved);
  const profile = id.split("/").slice(0, 2).join("/");
  const totals = (profiles[profile] ??= {
    feasible: 0,
    underdetermined: 0,
    uniquenessNotDecided: 0,
  });
  for (const axis of ["rank", "cross"]) {
    const system =
      axis === "rank"
        ? laneRankRelations(problem, original, 16)
        : crossRelations(problem, original.nodes, 16);
    const graph = normalizeRelations(system);
    for (const probe of probes(problem.nodes)) {
      counts.probes++;
      const first = feasibleWitness(system, graph, probe.rows);
      if (!first) {
        const proof =
          certificate(system, graph, probe.rows) ??
          projectionCertificate(graph, probe.rows);
        assert(
          proof && checkCertificate(graph, probe.rows, proof),
          `${id}/${axis}/${probe.name}: missing feasibility classification`,
        );
        counts.contradictory++;
        continue;
      }
      assert(checkFeasibleWitness(graph, probe.rows, first));
      counts.feasible++;
      totals.feasible++;
      const second = variationWitness(system, graph, probe.rows, first);
      if (!second) {
        unresolved.push({ id, axis, probe: probe.name });
        counts.uniquenessNotDecided++;
        totals.uniquenessNotDecided++;
        continue;
      }
      assert(
        checkVariationWitness(graph, probe.rows, [first, second]),
        `${id}/${axis}/${probe.name}`,
      );
      counts.underdetermined++;
      totals.underdetermined++;
      await write(`${id}/${axis}-${probe.name}`, {
        id,
        axis,
        probe: probe.name,
        conclusion: "underdetermined-over-rationals",
        rows: probe.rows,
        variables: graph.variables,
        values: [first, second],
      });
    }
  }
}
await write("summary", { ...counts, profiles, unresolved });
console.log(JSON.stringify({ ...counts, profiles, unresolved }, null, 2));
