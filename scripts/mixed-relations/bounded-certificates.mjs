// Rebuild first. Exercise the bounded core directly, including conflicts that
// the earlier offline classifier can prove without full projection.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { format } from "prettier";
import { corpus, geometry } from "./corpus.mjs";
import { probes } from "./probes.mjs";
import { classifyMixed } from "./classify.mjs";
import { projectionCertificate } from "./project-certificate.mjs";
import { checkCertificate } from "./certificate.mjs";
import { projectMixedContradiction } from "../../dist/layout/relations/mixed-contradiction.js";
import { checkMixedContradiction } from "../../dist/layout/relations/check-mixed-contradiction.js";
import { laneRankRelations } from "../../dist/layout/relations/lane-rank.js";
import { crossRelations } from "../../dist/layout/relations/cross.js";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const destination = resolve(
  process.argv[2] ?? ".cache/mixed-relations/bounded-certificates",
);
const maxRows = 10_000;
const summary = {
  maxRows,
  contradictory: 0,
  checked: 0,
  budgetMisses: 0,
  cases: [],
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
      const result = classifyMixed(system, probe.rows);
      assert(result);
      if (result.status !== "contradictory") continue;
      summary.contradictory++;
      const proof = projectMixedContradiction(graph, probe.rows, maxRows);
      if (!proof) {
        summary.budgetMisses++;
        continue;
      }
      assert(checkMixedContradiction(graph, probe.rows, proof));
      assert(
        checkCertificate(
          graph,
          probe.rows,
          projectionCertificate(graph, probe.rows, maxRows),
        ),
      );
      summary.checked++;
      let lower = 0;
      let upper = maxRows;
      while (lower < upper) {
        const middle = Math.floor((lower + upper) / 2);
        if (projectMixedContradiction(graph, probe.rows, middle))
          upper = middle;
        else lower = middle + 1;
      }
      summary.cases.push({
        id: `${id}/${axis}-${probe.name}`,
        minimumRowBudget: upper,
      });
    }
  }
}
const text = await format(JSON.stringify(summary), { parser: "json" });
assert(text.split("\n").length <= 501);
mkdirSync(destination, { recursive: true });
writeFileSync(resolve(destination, "summary.json"), text);
console.log(text);
