import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import { promisify } from "node:util";

const [target] = process.argv.slice(2);
assert(target, "Pass a built repository checkout");
const root = resolve(target);
const temporary = mkdtempSync(resolve(tmpdir(), "epic154-counters-"));
const here = new URL(".", import.meta.url);
const source = (file) => resolve(root, file);
const copy = (file) =>
  cpSync(source(file), resolve(temporary, file), { recursive: true });
const hook = "globalThis.epic154Counters";
const execute = promisify(execFile);

const entryPoints = {
  "layout/difference/placement": { prepareDifference: "admission.difference" },
  "layout/exact/placement": { prepareExact: "admission.mixedGrid" },
  "layout/math/singleton": { solveSingleton: "equality.orderedPivots" },
  "layout/math/affine-reduction": { reduceAffine: "equality.affineReduction" },
  "layout/relations/linear": { solveLinearEqualities: "equality.elimination" },
  "layout/relations/affine-state": {
    emptyState: "equality.kernelInitializations",
  },
  "layout/math/grid-lattice": { deriveGrid: "grid.scopedLattice" },
  "layout/relations/integer-lattice": { integerLattice: "grid.legacyLattice" },
  "layout/relations/integer-hermite": { integerHermite: "grid.hermite" },
  "layout/relations/lattice-grid": { latticeMixedGrid: "grid.latticeAttempts" },
  "layout/relations/mixed-grid": { nearbyMixedGrid: "grid.nearbyAttempts" },
  "layout/relations/mixed-variation": {
    projectMixedVariation: "equality.variation",
  },
  "layout/relations/stated-axis": { solveAxis: "branch.legacyAxisSearch" },
  "layout/relations/stated-solve": { placeInOrder: "branch.legacyAxisOrder" },
  "layout/math/logical-branches": { openBranch: "branch.scopedAlternative" },
  "layout/policy/relation-preferences": { tryHint: "preference.scopedTrial" },
  "layout/math/proof": { verify: "proof.verify" },
  "layout/relations/min-cost-flow": { minimumCostFlow: "objective.graphFlow" },
  "layout/relations/affine-simplex": {
    simplexMixed: "objective.affineSimplex",
  },
};

function patch(file, transform) {
  const path = resolve(temporary, file);
  const before = readFileSync(path, "utf8");
  const after = transform(before);
  assert.notEqual(after, before, path);
  writeFileSync(path, after);
}

function replaceOnce(input, from, to) {
  assert.equal(
    [...input.matchAll(new RegExp(from.source, "g"))].length,
    1,
    from.source,
  );
  return input.replace(from, to);
}

function install() {
  for (const path of ["dist", "scripts/comparison", "package.json"]) copy(path);
  for (const path of ["node_modules", "test", "examples"])
    symlinkSync(source(path), resolve(temporary, path));

  for (const [file, entries] of Object.entries(entryPoints)) {
    patch(`dist/${file}.js`, (input) =>
      Object.entries(entries).reduce(
        (text, [name, field]) =>
          replaceOnce(
            text,
            new RegExp(`(function ${name}\\([^\\n]*\\) \\{)`),
            `$1 ${hook}.hit("${field}");`,
          ),
        input,
      ),
    );
  }
  const probes = [
    [
      "layout/relation-selection",
      /(const candidate = solve\(input, \[\.\.\.accepted, hint\]\);)/,
      "preference.statedTrial",
    ],
    [
      "layout/place-relations",
      /(selection = selectRelations\(input, accepted\.slice\(0, -1\)\);)/,
      "preference.routeRetry",
    ],
    [
      "layout/relations/joint-preferences",
      /(for \(const relation of relations\) \{)/,
      "preference.sketchTrial",
      true,
    ],
  ];
  for (const [file, at, field, inside] of probes)
    patch(`dist/${file}.js`, (input) =>
      replaceOnce(
        input,
        at,
        inside ? `$1 ${hook}.hit("${field}");` : `${hook}.hit("${field}"); $1`,
      ),
    );
  patch("dist/layout/relations/rational.js", (input) => {
    let text = input;
    for (const op of ["add", "negate", "multiply", "divide"])
      text = replaceOnce(
        text,
        new RegExp(`(function ${op}\\([^\\n]*\\) \\{)`),
        `$1 ${hook}.hit("rational.${op}");`,
      );
    return replaceOnce(
      text,
      /(function gcd\(a, b\) \{)/,
      `$1 ${hook}.bitPair(a, b);`,
    );
  });
  patch("dist/layout/math/budget.js", (input) =>
    replaceOnce(
      input,
      /return chargeAllowed\(state, counters\(\{ arithmetic: count \}\)\);/,
      `const admitted = chargeAllowed(state, counters({ arithmetic: count })); if (admitted.kind === "allowed") ${hook}.arithmetic(bits, bound, count); return admitted;`,
    ),
  );
}

function telemetry(fields) {
  const counts = Object.fromEntries(fields.map((field) => [field, 0]));
  const limits = {
    normalizationNumeratorMagnitudeBits: 0,
    normalizationDenominatorMagnitudeBits: 0,
    normalizationMinNonZeroDenominatorBits: 0,
    budgetOperandBits: 0,
    budgetIntermediateBound: 0,
  };
  const width = (value) =>
    value === 0n ? 0 : (value < 0n ? -value : value).toString(2).length;
  return {
    hit(field) {
      counts[field]++;
    },
    bitPair(numerator, denominator) {
      counts["rational.normalize"]++;
      const bits = width(denominator);
      limits.normalizationNumeratorMagnitudeBits = Math.max(
        limits.normalizationNumeratorMagnitudeBits,
        width(numerator),
      );
      limits.normalizationDenominatorMagnitudeBits = Math.max(
        limits.normalizationDenominatorMagnitudeBits,
        bits,
      );
      if (bits)
        limits.normalizationMinNonZeroDenominatorBits = Math.min(
          limits.normalizationMinNonZeroDenominatorBits || bits,
          bits,
        );
    },
    arithmetic(bits, bound, count) {
      counts["budget.admittedArithmeticCalls"]++;
      counts["budget.admittedArithmeticCharge"] += count;
      limits.budgetOperandBits = Math.max(limits.budgetOperandBits, bits);
      limits.budgetIntermediateBound = Math.max(
        limits.budgetIntermediateBound,
        Number(bound),
      );
    },
    snapshot() {
      return { counts, limits };
    },
  };
}

function runner() {
  const fields = [
    ...Object.values(entryPoints).flatMap(Object.values),
    "preference.statedTrial",
    "preference.routeRetry",
    "preference.sketchTrial",
    "rational.add",
    "rational.negate",
    "rational.multiply",
    "rational.divide",
    "rational.normalize",
    "budget.admittedArithmeticCalls",
    "budget.admittedArithmeticCharge",
  ];
  let script = readFileSync(new URL("final-layout.mjs", here), "utf8");
  script = replaceOnce(
    script,
    /const warmSamples = \d+;/,
    "const warmSamples = 0;",
  );
  script = replaceOnce(
    script,
    /async function runCell/,
    `const telemetry = ${telemetry.toString()}; const fields = ${JSON.stringify(fields)}; ${hook} = telemetry(fields); async function runCell`,
  );
  script = replaceOnce(
    script,
    /result = await layout\(/,
    `${hook} = telemetry(fields); result = await layout(`,
  );
  script = replaceOnce(
    script,
    /const ms = performance\.now\(\) - started;/,
    `const layoutCounters = ${hook}.snapshot(); const ms = performance.now() - started;`,
  );
  script = replaceOnce(
    script,
    /samples.push\(\{ ms, proposals, failure \}\)/,
    "samples.push({ proposals, failure, layoutCounters })",
  );
  script = replaceOnce(
    script,
    /(const quality = check\()/,
    `${hook} = telemetry(fields); $1`,
  );
  script = replaceOnce(
    script,
    /      ms,\n      proposals,/,
    `      layoutCounters, reportCounters: ${hook}.snapshot(),\n      proposals,`,
  );
  const path = resolve(temporary, "cell.mjs");
  writeFileSync(path, script);
  return path;
}

try {
  install();
  const path = runner();
  const cases = [
    ...["1-1", "1-2", "2-4"].flatMap((id) =>
      ["plain", "required", "preferred"].map((variant) => [id, variant]),
    ),
    ["relations", "existing-mixed-example"],
  ];
  for (const engine of ["dagre", "elk"])
    for (const width of ["natural", "30"])
      for (const [id, variant] of cases) {
        const output = resolve(temporary, "sample.json");
        await execute(
          process.execPath,
          [path, "--cell", id, variant, engine, width],
          {
            cwd: temporary,
            encoding: "utf8",
            env: { ...process.env, EPIC154_LAYOUT_CELL: output },
          },
        );
        const {
          samples,
          loadMs: _loadMs,
          maxRSSKiB: _maxRSSKiB,
          ...cell
        } = JSON.parse(readFileSync(output, "utf8"));
        console.log(JSON.stringify({ ...cell, ...samples[0] }));
        rmSync(output);
      }
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
