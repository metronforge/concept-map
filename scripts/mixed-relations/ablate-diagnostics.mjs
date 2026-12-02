// Run after npm run build. Historical shortcuts run only in ignored copies.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { format } from "prettier";
import { corpus, geometry } from "./corpus.mjs";
import { probes } from "./probes.mjs";
import { classifyMixed as currentClassify } from "./classify.mjs";
import { checkMixedResult } from "./check-classify.mjs";
import { gridWitness, checkGridWitness } from "./grid.mjs";
import { checkGridVariationWitness } from "./grid-variation.mjs";
import { laneRankRelations } from "../../dist/layout/relations/lane-rank.js";
import { crossRelations } from "../../dist/layout/relations/cross.js";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";

const reference = "0d92b63fd096df4cd4632115e1f770af609cc2eb";
const destination = resolve(".cache/mixed-relations/diagnostic-ablation");
const historical = {};
for (const name of [
  "classify",
  "feasible",
  "certificate",
  "line-witness",
  "plane-witness",
]) {
  const { stdout } = await promisify(execFile)("git", [
    "show",
    `${reference}:scripts/mixed-relations/${name}.mjs`,
  ]);
  historical[`${name}.mjs`] = stdout;
}
function cut(source, startText, endText, replacement = "") {
  const start = source.indexOf(startText);
  const end = source.indexOf(endText, start);
  assert(start >= 0 && end > start, startText);
  return source.slice(0, start) + replacement + source.slice(end);
}
const edits = {
  greedy: (s) =>
    cut(
      s,
      "  const compact =",
      "  const proof =",
      "  const point = particular;\n",
    ),
  line: (s) =>
    cut(
      s,
      "  for (const start of [point, particular]) {",
      "  for (const start of [point, particular]) {\n    for (let i",
    ),
  plane: (s) =>
    cut(
      s,
      "  for (const start of [point, particular]) {\n    for (let i",
      "  const projected =",
    ),
  "equality-conflict": (s) =>
    cut(s, "  const equal = attempt(rows, sources);", "  for (const [edge, e]"),
  "single-bound": (s) =>
    cut(
      s,
      "  for (const [edge, e] of graph.edges.entries()) {",
      "  return null;\n}",
    ),
};
const cases = [];
for await (const { id, problem, resolved } of corpus()) {
  const original = geometry(resolved);
  for (const axis of ["rank", "cross"]) {
    const system =
      axis === "rank"
        ? laneRankRelations(problem, original, 16)
        : crossRelations(problem, original.nodes, 16);
    for (const probe of [{ name: "base", rows: [] }, ...probes(problem.nodes)])
      cases.push({
        name: `${id}/${axis}-${probe.name}`,
        system,
        rows: probe.rows,
      });
  }
}
assert.equal(cases.length, 396);
const report = { reference, systems: cases.length, variants: {} };
let baseline;
for (const variant of [
  "baseline",
  ...Object.keys(edits),
  "all-removed",
  "current",
]) {
  let classify = currentClassify;
  if (variant !== "current") {
    const folder = resolve(destination, variant);
    mkdirSync(folder, { recursive: true });
    const sources = Object.fromEntries(
      readdirSync("scripts/mixed-relations")
        .filter((name) => name.endsWith(".mjs"))
        .map((name) => [
          name,
          readFileSync(resolve("scripts/mixed-relations", name), "utf8"),
        ]),
    );
    Object.assign(sources, historical);
    for (const key of variant === "baseline"
      ? []
      : variant === "all-removed"
        ? Object.keys(edits)
        : [variant]) {
      const name = ["single-bound", "equality-conflict"].includes(key)
        ? "certificate.mjs"
        : "feasible.mjs";
      sources[name] = edits[key](sources[name]);
    }
    for (const [name, source] of Object.entries(sources))
      writeFileSync(
        resolve(folder, name),
        source.replaceAll(
          '"../../dist/',
          `"${pathToFileURL(resolve("dist")).href}/`,
        ),
      );
    classify = (await import(pathToFileURL(resolve(folder, "classify.mjs"))))
      .classifyMixed;
  }
  const counts = {
    determined: 0,
    underdetermined: 0,
    contradictory: 0,
    undecided: 0,
    checkedIntegerPoints: 0,
  };
  const statuses = [];
  for (const { name, system, rows } of cases) {
    const result = classify(system, rows);
    let status = result?.status ?? "undecided";
    if (result)
      assert(checkMixedResult(system, rows, result), `${variant}: ${name}`);
    if (status === "determined" || status === "underdetermined") {
      const graph = normalizeRelations(system);
      const first = gridWitness(graph, rows, result.point ?? result.values[0]);
      if (status === "determined") {
        if (first) {
          assert(checkGridWitness(graph, rows, first));
          counts.checkedIntegerPoints++;
        } else status = "undecided";
      } else {
        const second =
          first &&
          (gridWitness(graph, rows, result.values[1], first) ??
            gridWitness(graph, rows, first, first));
        if (second) {
          assert(checkGridVariationWitness(graph, rows, [first, second]));
          counts.checkedIntegerPoints += 2;
        } else status = "undecided";
      }
    }
    counts[status]++;
    statuses.push(status);
  }
  baseline ??= statuses;
  const changed = cases.flatMap(({ name }, i) =>
    statuses[i] === baseline[i] ? [] : [name],
  );
  report.variants[variant] = {
    ...counts,
    changedClassifications: changed.length,
  };
  writeFileSync(
    resolve(destination, `${variant}-changed.json`),
    await format(JSON.stringify(changed), { parser: "json" }),
  );
  console.log(variant, report.variants[variant]);
}
const text = await format(JSON.stringify(report), { parser: "json" });
assert(text.split("\n").length <= 501);
writeFileSync(resolve(destination, "summary.json"), text);

assert.deepEqual(report.variants.baseline, {
  determined: 4,
  underdetermined: 341,
  contradictory: 51,
  undecided: 0,
  checkedIntegerPoints: 686,
  changedClassifications: 0,
});
assert.deepEqual(report.variants["all-removed"], report.variants.baseline);
assert.deepEqual(report.variants.current, report.variants.baseline);
