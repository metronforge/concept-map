// Rebuild first. Exercise complete typed classification, not offline shortcuts.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { format } from "prettier";
import { corpus, geometry } from "./corpus.mjs";
import { probes } from "./probes.mjs";
import { sourceEqualities } from "./feasible.mjs";
import { classifyMixed as offlineClassify } from "./classify.mjs";
import { checkMixedResult as offlineCheck } from "./check-classify.mjs";
import { classifyMixed } from "../../dist/layout/relations/mixed-classify.js";
import { checkMixedResult } from "../../dist/layout/relations/check-mixed-result.js";
import { laneRankRelations } from "../../dist/layout/relations/lane-rank.js";
import { crossRelations } from "../../dist/layout/relations/cross.js";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const destination = resolve(
  process.argv[2] ?? ".cache/mixed-relations/bounded-classification",
);
const maxRowsPerSearch = 10_000;
const tally = () => ({ determined: 0, underdetermined: 0, contradictory: 0 });
const summary = {
  maxRowsPerSearch,
  systems: 0,
  checked: 0,
  budgetMisses: 0,
  statuses: tally(),
  profiles: {},
};
const packPoint = (point) =>
  point.map((r) => [String(r.numerator), String(r.denominator)]);
const packWeights = (weights) =>
  weights.flatMap((r, row) =>
    r.numerator === 0n
      ? []
      : [{ row, weight: [String(r.numerator), String(r.denominator)] }],
  );
const packProof = (proof) => ({
  edges: packWeights(proof.bounds),
  probes: packWeights(proof.equalities),
});
function pack(result) {
  switch (result.status) {
    case "contradictory":
      return { status: result.status, proof: packProof(result.proof) };
    case "underdetermined":
      return { status: result.status, values: result.values.map(packPoint) };
    case "determined":
      return {
        status: result.status,
        point: packPoint(result.point),
        fixed: result.fixed.map((proofs) => proofs.map(packProof)),
      };
  }
}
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
      summary.systems++;
      const rows = [...sourceEqualities(system, graph), ...probe.rows];
      const result = classifyMixed(graph, rows, maxRowsPerSearch);
      if (!result) {
        summary.budgetMisses++;
        continue;
      }
      assert(
        checkMixedResult(graph, rows, result),
        `${id}/${axis}-${probe.name}`,
      );
      assert(
        offlineCheck(system, rows, JSON.parse(JSON.stringify(pack(result)))),
      );
      assert.equal(result.status, offlineClassify(system, probe.rows)?.status);
      summary.checked++;
      summary.statuses[result.status]++;
      counts[result.status]++;
    }
  }
}
assert.equal(summary.systems, 396);
assert.equal(summary.checked, summary.systems);
assert.equal(summary.budgetMisses, 0);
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
