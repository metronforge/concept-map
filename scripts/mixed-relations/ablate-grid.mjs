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

// Includes the odd-prime change, already present when cleanup was requested.
// The author's raw-data archive remains archive/mixed-relations-94 at 0d92b63f.
const reference = "7aaa38f1bdd4443b3b1557c1a9c3e987f95d6bd3";
const destination = resolve(".cache/mixed-relations/grid-ablation");
const modules = [
  "linear",
  "mixed-grid-system",
  "mixed-grid-result",
  "check-mixed-grid-system",
  "mixed-grid-line",
  "mixed-grid-divisibility",
  "check-mixed-grid-divisibility",
  "mixed-grid-parity",
  "mixed-grid-primes",
];
const sources = {};
for (const name of modules) {
  const { stdout } = await promisify(execFile)("git", [
    "show",
    `${reference}:src/layout/relations/${name}.ts`,
  ]);
  sources[name] = stdout;
}
const disableFunction = (name) => (source) => {
  const pattern = new RegExp(
    `(function ${name}\\([\\s\\S]*?\\n?\\)[^{]*\\{)[\\s\\S]*?\\n}`,
    "m",
  );
  assert(pattern.test(source), name);
  return source.replace(pattern, "$1\n  return null;\n}");
};
const edits = {
  "primitive-line": ["mixed-grid-line", disableFunction("mixedGridLine")],
  "fractional-singleton": [
    "mixed-grid-system",
    (s) =>
      s.replace(
        "result.point.some((v) => v.numerator % v.denominator !== 0n)",
        "false",
      ),
  ],
  "single-row-divisibility": [
    "mixed-grid-system",
    (s) => s.replace("checkMixedGridDivisibility(graph, rows, i)", "false"),
  ],
  "reduced-row-divisibility": [
    "mixed-grid-divisibility",
    (s) => s.replace("reducedLinearCombinations(graph.variables, rows)", "[]"),
  ],
  "pairwise-divisibility": [
    "mixed-grid-divisibility",
    disableFunction("pairedCombination"),
  ],
  parity: ["mixed-grid-parity", disableFunction("mixedGridParity")],
  "odd-primes": ["mixed-grid-primes", disableFunction("mixedGridOddPrimes")],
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
const report = {
  reference,
  systems: cases.length,
  maxRows: 10_000,
  maxNodes: 10_000,
  variants: {},
};
let baseline;
for (const variant of [
  "baseline",
  ...Object.keys(edits),
  "all-removed",
  "current",
]) {
  let solve = currentSolve;
  let check = currentCheck;
  if (variant !== "current") {
    const folder = resolve(destination, variant);
    cpSync("dist/layout/relations", folder, { recursive: true });
    const modified = { ...sources };
    const changes =
      variant === "all-removed"
        ? Object.values(edits)
        : variant === "baseline"
          ? []
          : [edits[variant]];
    for (const [name, edit] of changes) {
      const before = modified[name];
      modified[name] = edit(before);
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
  report.variants[variant] = { ...counts, checkedIntegerPoints, changed };
}
assert.deepEqual(report.variants.baseline, {
  determined: 4,
  underdetermined: 341,
  contradictory: 51,
  undecided: 0,
  checkedIntegerPoints: 686,
  changed: [],
});
assert.deepEqual(report.variants.current, report.variants.baseline);
assert.deepEqual(report.variants["all-removed"], report.variants.baseline);
mkdirSync(destination, { recursive: true });
const text = await format(JSON.stringify(report), { parser: "json" });
writeFileSync(resolve(destination, "summary.json"), text);
console.log(text);
