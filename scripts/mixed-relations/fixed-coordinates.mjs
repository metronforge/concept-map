// Run after npm run build. Read existing points; never rewrite earlier evidence.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { format } from "prettier";
import { corpus, geometry } from "./corpus.mjs";
import { probes } from "./probes.mjs";
import { fixedWitness } from "./fixed.mjs";
import { checkFixedWitness } from "./check-fixed.mjs";
import { checkVariationWitness } from "./check-variation.mjs";
import { laneRankRelations } from "../../dist/layout/relations/lane-rank.js";
import { crossRelations } from "../../dist/layout/relations/cross.js";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const destination = resolve(
  process.argv[2] ?? "docs/evidence/mixed-relations/fixed",
);
async function write(name, data) {
  const file = resolve(destination, `${name}.json`);
  const text = await format(JSON.stringify(data), { parser: "json" });
  assert(text.split("\n").length <= 501, `Evidence exceeds 500 lines: ${name}`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
}
const counts = {
  systems: 0,
  coordinates: 0,
  fixed: 0,
  moving: 0,
  undecided: 0,
};
const profiles = {};
for await (const { id, problem, resolved } of corpus()) {
  const original = geometry(resolved);
  const profile = id.split("/").slice(0, 2).join("/");
  const totals = (profiles[profile] ??= { fixed: 0, moving: 0, undecided: 0 });
  for (const axis of ["rank", "cross"]) {
    const system =
      axis === "rank"
        ? laneRankRelations(problem, original, 16)
        : crossRelations(problem, original.nodes, 16);
    const graph = normalizeRelations(system);
    for (const probe of probes(problem.nodes)) {
      const name = `${id}/${axis}-${probe.name}`;
      let pair;
      try {
        pair = JSON.parse(
          readFileSync(
            `docs/evidence/mixed-relations/variations/${name}.json`,
            "utf8",
          ),
        ).values;
      } catch (error) {
        if (error.code === "ENOENT") continue; // Contradictory: no point pair.
        throw error;
      }
      assert(checkVariationWitness(graph, probe.rows, pair));
      counts.systems++;
      for (const [coordinate, variable] of graph.variables.entries()) {
        counts.coordinates++;
        const moved =
          BigInt(pair[0][coordinate][0]) * BigInt(pair[1][coordinate][1]) !==
          BigInt(pair[1][coordinate][0]) * BigInt(pair[0][coordinate][1]);
        const proof = moved
          ? null
          : fixedWitness(graph, probe.rows, pair[0], coordinate);
        const status = moved ? "moving" : proof ? "fixed" : "undecided";
        counts[status]++;
        totals[status]++;
        if (!proof) continue;
        assert(
          checkFixedWitness(graph, probe.rows, pair[0], coordinate, proof),
        );
        await write(`${name}/${coordinate}`, {
          id,
          axis,
          probe: probe.name,
          variable,
          coordinate,
          conclusion: "fixed-over-rationals",
          point: pair[0],
          proof,
        });
      }
    }
  }
}
assert.equal(counts.systems, 209);
await write("summary", { ...counts, profiles });
console.log(JSON.stringify({ ...counts, profiles }, null, 2));
