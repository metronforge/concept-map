// Run after npm run build. Earlier evidence is read and independently checked.
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { format } from "prettier";
import { corpus, geometry } from "./corpus.mjs";
import { probes } from "./probes.mjs";
import { variationWitness } from "./variation.mjs";
import { checkVariationWitness } from "./check-variation.mjs";
import { checkFixedWitness } from "./check-fixed.mjs";
import { laneRankRelations } from "../../dist/layout/relations/lane-rank.js";
import { crossRelations } from "../../dist/layout/relations/cross.js";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const destination = resolve(process.argv[2] ?? "/tmp/mixed-moving-reports");
const previous = "docs/evidence/mixed-relations";
function read(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}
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
  addedWitnesses: 0,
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
      const earlier = read(`${previous}/variations/${name}.json`);
      if (!earlier) continue; // Contradictory probes have no feasible pair.
      const pair = earlier.values;
      assert(checkVariationWitness(graph, probe.rows, pair));
      counts.systems++;
      const pending = new Set();
      const record = (status) => {
        counts[status]++;
        totals[status]++;
      };
      for (const coordinate of graph.variables.keys()) {
        counts.coordinates++;
        const fixed = read(`${previous}/fixed/${name}/${coordinate}.json`);
        if (fixed) {
          assert.equal(fixed.coordinate, coordinate);
          assert(
            checkFixedWitness(
              graph,
              probe.rows,
              fixed.point,
              coordinate,
              fixed.proof,
            ),
          );
          record("fixed");
        } else if (checkVariationWitness(graph, probe.rows, pair, coordinate)) {
          record("moving");
        } else pending.add(coordinate);
      }
      // One checked pair may show motion in several pending coordinates. Save
      // it once, listing only coordinates whose motion is independently checked.
      for (const coordinate of pending) {
        const second = variationWitness(
          system,
          graph,
          probe.rows,
          pair[0],
          coordinate,
        );
        if (!second) {
          pending.delete(coordinate);
          record("undecided");
          continue;
        }
        const values = [pair[0], second];
        assert(checkVariationWitness(graph, probe.rows, values, coordinate));
        const coordinates = [...pending].filter((i) =>
          checkVariationWitness(graph, probe.rows, values, i),
        );
        assert(coordinates.includes(coordinate));
        await write(`${name}/${coordinate}`, {
          id,
          axis,
          probe: probe.name,
          coordinate,
          coordinates,
          variables: graph.variables,
          conclusion: "moving-over-rationals",
          values,
        });
        counts.addedWitnesses++;
        for (const i of coordinates) {
          pending.delete(i);
          record("moving");
        }
      }
    }
  }
}
assert.equal(counts.systems, 209);
assert.equal(
  counts.coordinates,
  counts.fixed + counts.moving + counts.undecided,
);
await write("summary", { ...counts, profiles });
console.log(JSON.stringify({ ...counts, profiles }, null, 2));
