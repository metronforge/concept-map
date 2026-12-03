// Run after npm run build; optional output directory supports independent replay.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { format } from "prettier";
import { corpus, geometry } from "./corpus.mjs";
import { projectionCertificate } from "./project-certificate.mjs";
import { probes, auditProbe } from "./probes.mjs";
import { checkCertificate } from "./certificate.mjs";
import { laneRankRelations } from "../../dist/layout/relations/lane-rank.js";
import { crossRelations } from "../../dist/layout/relations/cross.js";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const destination = resolve(
  process.argv[2] ?? ".cache/mixed-relations/certificates",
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
  contradictions: 0,
  certified: 0,
  missedBySubstitution: 0,
};
for await (const { id, problem, resolved } of corpus()) {
  const original = geometry(resolved);
  for (const axis of ["rank", "cross"]) {
    const system =
      axis === "rank"
        ? laneRankRelations(problem, original, 16)
        : crossRelations(problem, original.nodes, 16);
    const graph = normalizeRelations(system);
    for (const probe of probes(problem.nodes)) {
      counts.probes++;
      const audit = auditProbe(system, graph, probe);
      if (audit.mixedConclusion !== "contradictory") continue;
      counts.contradictions++;
      const proof = projectionCertificate(graph, probe.rows);
      assert(
        checkCertificate(graph, probe.rows, proof),
        `${id}/${axis}/${probe.name}`,
      );
      counts.certified++;
      if (audit.currentStatus !== "contradictory")
        counts.missedBySubstitution++;
      // Sparse weights refer to the normalized input graph, rebuilt on replay.
      // Include source names and exact bound rows so a reader can inspect them.
      await write(`${id}/${axis}-${probe.name}`, {
        id,
        axis,
        probe: probe.name,
        rows: probe.rows,
        proof,
        bounds: proof.edges.map(({ row }) => ({ row, ...graph.edges[row] })),
      });
    }
  }
}
await write("summary", counts);
console.log(JSON.stringify(counts, null, 2));
