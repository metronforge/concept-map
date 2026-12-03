// Run after npm run build; all proof searches remain offline.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { format } from "prettier";
import { corpus, geometry } from "./corpus.mjs";
import { probes } from "./probes.mjs";
import { classifyMixed } from "./classify.mjs";
import { checkMixedResult } from "./check-classify.mjs";
import { laneRankRelations } from "../../dist/layout/relations/lane-rank.js";
import { crossRelations } from "../../dist/layout/relations/cross.js";

const destination = resolve(
  process.argv[2] ?? ".cache/mixed-relations/classification",
);
const tally = () => ({
  determined: 0,
  underdetermined: 0,
  contradictory: 0,
  undecided: 0,
});
const summary = {
  systems: 0,
  base: tally(),
  probes: tally(),
  profiles: {},
  determinedCases: [],
};
for await (const { id, problem, resolved } of corpus()) {
  const original = geometry(resolved);
  const profile = id.split("/").slice(0, 2).join("/");
  const totals = (summary.profiles[profile] ??= {
    base: tally(),
    probes: tally(),
  });
  for (const axis of ["rank", "cross"]) {
    const system =
      axis === "rank"
        ? laneRankRelations(problem, original, 16)
        : crossRelations(problem, original.nodes, 16);
    for (const { name, rows } of [
      { name: "base", rows: [] },
      ...probes(problem.nodes),
    ]) {
      const result = classifyMixed(system, rows);
      // JSON roundtrip also tests that no BigInt or implicit metadata is needed.
      if (result)
        assert(
          checkMixedResult(system, rows, JSON.parse(JSON.stringify(result))),
        );
      const status = result?.status ?? "undecided";
      const group = name === "base" ? "base" : "probes";
      summary.systems++;
      summary[group][status]++;
      totals[group][status]++;
      if (status === "determined")
        summary.determinedCases.push(`${id}/${axis}-${name}`);
    }
  }
}
assert.equal(summary.systems, 396);
const text = await format(JSON.stringify(summary), { parser: "json" });
assert(text.split("\n").length <= 501);
mkdirSync(destination, { recursive: true });
writeFileSync(resolve(destination, "summary.json"), text);
console.log(text);
