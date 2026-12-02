// Rebuild first. Directly exercise the typed feasible-point search, not the
// greedy/line/plane shortcuts used by the existing offline classifier.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { format } from "prettier";
import { corpus, geometry } from "./corpus.mjs";
import { probes } from "./probes.mjs";
import { sourceEqualities } from "./feasible.mjs";
import { classifyMixed } from "./classify.mjs";
import { checkFeasibleWitness } from "./check-feasible.mjs";
import { projectMixedFeasible } from "../../dist/layout/relations/mixed-feasible.js";
import { checkMixedFeasible } from "../../dist/layout/relations/check-mixed-feasible.js";
import { laneRankRelations } from "../../dist/layout/relations/lane-rank.js";
import { crossRelations } from "../../dist/layout/relations/cross.js";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const destination = resolve(
  process.argv[2] ?? ".cache/mixed-relations/bounded-feasibility",
);
const maxRows = 10_000;
const summary = {
  maxRows,
  systems: 0,
  feasible: 0,
  checked: 0,
  budgetMisses: 0,
  contradictoryControls: 0,
  largestMinimumRowBudget: 0,
  largestBudgetCase: null,
  profiles: {},
};
for await (const { id, problem, resolved } of corpus()) {
  const original = geometry(resolved);
  const profile = id.split("/").slice(0, 2).join("/");
  const counts = (summary.profiles[profile] ??= {
    checked: 0,
    budgetMisses: 0,
  });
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
      const status = classifyMixed(system, probe.rows)?.status;
      assert(status);
      const rows = [...sourceEqualities(system, graph), ...probe.rows];
      const point = projectMixedFeasible(graph, rows, maxRows);
      if (status === "contradictory") {
        summary.contradictoryControls++;
        assert.equal(point, null);
        continue;
      }
      summary.feasible++;
      if (!point) {
        summary.budgetMisses++;
        counts.budgetMisses++;
        continue;
      }
      assert(checkMixedFeasible(graph, rows, point));
      const packed = point.map((v) => [
        String(v.numerator),
        String(v.denominator),
      ]);
      assert(
        checkFeasibleWitness(graph, rows, JSON.parse(JSON.stringify(packed))),
      );
      summary.checked++;
      counts.checked++;
      let low = 0;
      let high = maxRows;
      while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if (projectMixedFeasible(graph, rows, middle)) high = middle;
        else low = middle + 1;
      }
      if (high > summary.largestMinimumRowBudget) {
        summary.largestMinimumRowBudget = high;
        summary.largestBudgetCase = `${id}/${axis}-${probe.name}`;
      }
    }
  }
}
const text = await format(JSON.stringify(summary), { parser: "json" });
assert(text.split("\n").length <= 501);
mkdirSync(destination, { recursive: true });
writeFileSync(resolve(destination, "summary.json"), text);
console.log(text);
