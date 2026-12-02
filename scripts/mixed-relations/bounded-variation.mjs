// Rebuild first. Measure typed motion on base and prospective corpus systems.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { format } from "prettier";
import { corpus, geometry } from "./corpus.mjs";
import { probes } from "./probes.mjs";
import { feasibleWitness, sourceEqualities } from "./feasible.mjs";
import { checkVariationWitness } from "./check-variation.mjs";
import { projectMixedVariation } from "../../dist/layout/relations/mixed-variation.js";
import { checkMixedVariation } from "../../dist/layout/relations/check-mixed-variation.js";
import { ratio } from "../../dist/layout/relations/rational.js";
import { laneRankRelations } from "../../dist/layout/relations/lane-rank.js";
import { crossRelations } from "../../dist/layout/relations/cross.js";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const destination = resolve(
  process.argv[2] ?? ".cache/mixed-relations/bounded-variation",
);
const maxRowsPerSign = 10_000;
const summary = {
  maxRowsPerSign,
  systems: 0,
  checked: 0,
  fixedControls: 0,
  withoutFeasiblePoint: 0,
  budgetMisses: 0,
  largestMinimumRowBudgetPerSign: 0,
  largestBudgetCase: null,
  profiles: {},
};
for await (const { id, problem, resolved } of corpus()) {
  const original = geometry(resolved);
  const profile = id.split("/").slice(0, 2).join("/");
  const counts = (summary.profiles[profile] ??= { checked: 0 });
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
      const first = feasibleWitness(system, graph, probe.rows);
      if (!first) {
        summary.withoutFeasiblePoint++;
        continue;
      }
      const rows = [...sourceEqualities(system, graph), ...probe.rows];
      const point = first.map(([n, d]) => ratio(BigInt(n), BigInt(d)));
      const second = projectMixedVariation(graph, rows, point, maxRowsPerSign);
      const fixedControl =
        id.endsWith("/sketch-required") && probe.name === "base";
      if (fixedControl) {
        assert.equal(second, null);
        summary.fixedControls++;
        continue;
      }
      if (!second) {
        summary.budgetMisses++;
        continue;
      }
      assert(checkMixedVariation(graph, rows, [point, second]));
      const packed = second.map((v) => [
        String(v.numerator),
        String(v.denominator),
      ]);
      assert(checkVariationWitness(graph, probe.rows, [first, packed]));
      summary.checked++;
      counts.checked++;
      let low = 0;
      let high = maxRowsPerSign;
      while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if (projectMixedVariation(graph, rows, point, middle)) high = middle;
        else low = middle + 1;
      }
      if (high > summary.largestMinimumRowBudgetPerSign) {
        summary.largestMinimumRowBudgetPerSign = high;
        summary.largestBudgetCase = `${id}/${axis}-${probe.name}`;
      }
    }
  }
}
assert.equal(summary.systems, 396);
assert.equal(summary.checked, 341);
assert.equal(summary.fixedControls, 4);
assert.equal(summary.withoutFeasiblePoint, 51);
assert.equal(summary.budgetMisses, 0);
const text = await format(JSON.stringify(summary), { parser: "json" });
assert(text.split("\n").length <= 501);
mkdirSync(destination, { recursive: true });
writeFileSync(resolve(destination, "summary.json"), text);
console.log(text);
