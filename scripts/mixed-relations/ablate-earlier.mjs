// Run after npm run build. Restore only historical modules in an ignored copy;
// never change the working source, dist, recorded evidence or archive branch.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { format } from "prettier";
import { corpus, geometry } from "./corpus.mjs";
import { probes } from "./probes.mjs";
import { laneRankRelations } from "../../dist/layout/relations/lane-rank.js";
import { crossRelations } from "../../dist/layout/relations/cross.js";
import { solveMixedGridSystem as currentSolve } from "../../dist/layout/relations/mixed-grid-system.js";
import { checkMixedGridSystem as currentCheck } from "../../dist/layout/relations/check-mixed-grid-system.js";

// Freeze the pre-ablation implementation so later removals remain reproducible.
const reference = "8c800e15e60eb670a26cc5279286be477972b3f1";
const destination = resolve(".cache/mixed-relations/earlier-ablation");
const edits = {
  feasibility: ["mixed-feasible", "projectMixedFeasible"],
  contradiction: ["mixed-contradiction", "projectMixedContradiction"],
  fixed: ["mixed-fixed", "projectMixedFixed"],
  "signed-basis": ["mixed-variation", "signed-basis"],
  "coupled-cones": ["mixed-variation", "coupledDirections"],
  "nearby-grid": ["mixed-grid", "nearbyMixedGrid"],
  "second-seed-fallback": ["mixed-grid-system", "second-seed-fallback"],
};
const modules = [...new Set(Object.values(edits).map(([name]) => name))];
const sources = {};
for (const name of modules) {
  const { stdout } = await promisify(execFile)("git", [
    "show",
    `${reference}:src/layout/relations/${name}.ts`,
  ]);
  sources[name] = stdout;
}
function edit(source, mechanism) {
  if (mechanism === "signed-basis") {
    const start = source.indexOf("  for (const direction of basis) {");
    const end = source.indexOf("  yield* coupledDirections", start);
    assert(start >= 0 && end > start);
    return source.slice(0, start) + source.slice(end);
  }
  if (mechanism === "second-seed-fallback")
    return source.replace(
      " ??\n    nearbyMixedGrid(graph, rows, first, maxNodes, first)",
      "",
    );
  const file = ts.createSourceFile(
    "input.ts",
    source,
    ts.ScriptTarget.Latest,
    true,
  );
  const fn = file.statements.find(
    (node) => ts.isFunctionDeclaration(node) && node.name?.text === mechanism,
  );
  assert(fn?.body, mechanism);
  const body = mechanism === "coupledDirections" ? "{}" : "{ return null; }";
  return source.slice(0, fn.body.pos) + body + source.slice(fn.body.end);
}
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
const report = {
  reference,
  systems: cases.length,
  maxRows: 10_000,
  maxNodes: 10_000,
  variants: {},
};
let baseline;
const removed = ["signed-basis", "second-seed-fallback"];
const retained = Object.keys(edits).filter((key) => !removed.includes(key));
for (const variant of [
  "baseline",
  ...Object.keys(edits),
  "both-removed",
  ...retained.map((key) => `cleaned-${key}`),
  "current",
]) {
  let solve = currentSolve;
  let check = currentCheck;
  if (variant !== "current") {
    const folder = resolve(destination, variant);
    cpSync("dist/layout/relations", folder, { recursive: true });
    const modified = { ...sources };
    const keys =
      variant === "baseline"
        ? []
        : variant === "both-removed"
          ? removed
          : variant.startsWith("cleaned-")
            ? [...removed, variant.slice(8)]
            : [variant];
    const changes = keys.map((key) => edits[key]);
    for (const [name, mechanism] of changes) {
      const before = modified[name];
      modified[name] = edit(before, mechanism);
      assert.notEqual(modified[name], before, `${variant}: ${name}`);
    }
    for (const [name, source] of Object.entries(modified))
      writeFileSync(
        resolve(folder, `${name}.js`),
        ts.transpileModule(source, {
          compilerOptions: {
            target: ts.ScriptTarget.ES2023,
            module: ts.ModuleKind.ESNext,
          },
        }).outputText,
      );
    solve = (
      await import(pathToFileURL(resolve(folder, "mixed-grid-system.js")))
    ).solveMixedGridSystem;
    check = (
      await import(pathToFileURL(resolve(folder, "check-mixed-grid-system.js")))
    ).checkMixedGridSystem;
  }
  const counts = {
    determined: 0,
    underdetermined: 0,
    contradictory: 0,
    undecided: 0,
  };
  let checkedIntegerPoints = 0;
  const statuses = [];
  for (const { name, system, rows } of cases) {
    const result = solve(system, rows, report.maxRows, report.maxNodes);
    const status = result?.status ?? "undecided";
    if (result) assert(check(system, rows, result), `${variant}: ${name}`);
    counts[status]++;
    checkedIntegerPoints +=
      status === "determined" ? 1 : status === "underdetermined" ? 2 : 0;
    statuses.push(status);
  }
  baseline ??= statuses;
  const changed = cases.flatMap(({ name }, i) =>
    statuses[i] === baseline[i] ? [] : [name],
  );
  const detail = await format(JSON.stringify(changed), { parser: "json" });
  assert(detail.split("\n").length <= 501);
  mkdirSync(destination, { recursive: true });
  writeFileSync(resolve(destination, `${variant}-changed.json`), detail);
  report.variants[variant] = {
    ...counts,
    checkedIntegerPoints,
    changedClassifications: changed.length,
  };
}
assert.deepEqual(report.variants.baseline, {
  determined: 4,
  underdetermined: 341,
  contradictory: 51,
  undecided: 0,
  checkedIntegerPoints: 686,
  changedClassifications: 0,
});
assert.deepEqual(report.variants.current, report.variants.baseline);
assert.deepEqual(report.variants["both-removed"], report.variants.baseline);

mkdirSync(destination, { recursive: true });
const text = await format(JSON.stringify(report), { parser: "json" });
assert(text.split("\n").length <= 501);
writeFileSync(resolve(destination, "summary.json"), text);
console.log(text);
