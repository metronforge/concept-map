// Rebuild first. Directly exercise bounded typed fixed-coordinate proofs on
// recorded corpus cases, retaining both the typed and offline input checkers.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { format } from "prettier";
import { corpus, geometry } from "./corpus.mjs";
import { probes } from "./probes.mjs";
import { checkFixedWitness } from "./check-fixed.mjs";
import { projectMixedFixed } from "../../dist/layout/relations/mixed-fixed.js";
import { checkMixedFixed } from "../../dist/layout/relations/check-mixed-fixed.js";
import { ratio } from "../../dist/layout/relations/rational.js";
import { laneRankRelations } from "../../dist/layout/relations/lane-rank.js";
import { crossRelations } from "../../dist/layout/relations/cross.js";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const destination = resolve(
  process.argv[2] ?? ".cache/mixed-relations/bounded-fixed",
);
const maxRowsPerSign = 10_000;
const summary = {
  maxRowsPerSign,
  fixedCoordinates: 0,
  checked: 0,
  budgetMisses: 0,
  largestMinimumRowBudgetPerSign: 0,
  largestBudgetCase: null,
  profiles: {},
};
const pack = (weights) =>
  weights.flatMap((w, row) =>
    w.numerator === 0n
      ? []
      : [{ row, weight: [String(w.numerator), String(w.denominator)] }],
  );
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
    for (const probe of probes(problem.nodes)) {
      for (const coordinate of graph.variables.keys()) {
        const name = `${id}/${axis}-${probe.name}/${coordinate}`;
        const file = `.cache/mixed-relations/fixed/${name}.json`;
        if (!existsSync(file)) continue;
        const recorded = JSON.parse(readFileSync(file, "utf8"));
        const point = recorded.point.map(([n, d]) =>
          ratio(BigInt(n), BigInt(d)),
        );
        summary.fixedCoordinates++;
        const proof = projectMixedFixed(
          graph,
          probe.rows,
          point,
          coordinate,
          maxRowsPerSign,
        );
        if (!proof) {
          summary.budgetMisses++;
          counts.budgetMisses++;
          continue;
        }
        assert(checkMixedFixed(graph, probe.rows, point, coordinate, proof));
        const packed = proof.map((p) => ({
          edges: pack(p.bounds),
          probes: pack(p.equalities),
        }));
        assert.deepEqual(packed, recorded.proof);
        assert(
          checkFixedWitness(
            graph,
            probe.rows,
            recorded.point,
            coordinate,
            packed,
          ),
        );
        summary.checked++;
        counts.checked++;
        let low = 0;
        let high = maxRowsPerSign;
        while (low < high) {
          const middle = Math.floor((low + high) / 2);
          if (projectMixedFixed(graph, probe.rows, point, coordinate, middle))
            high = middle;
          else low = middle + 1;
        }
        if (high > summary.largestMinimumRowBudgetPerSign) {
          summary.largestMinimumRowBudgetPerSign = high;
          summary.largestBudgetCase = name;
        }
      }
    }
  }
}
assert.equal(summary.fixedCoordinates, 281);
assert.equal(summary.checked, summary.fixedCoordinates);
assert.equal(summary.budgetMisses, 0);
const text = await format(JSON.stringify(summary), { parser: "json" });
assert(text.split("\n").length <= 501);
mkdirSync(destination, { recursive: true });
writeFileSync(resolve(destination, "summary.json"), text);
console.log(text);
