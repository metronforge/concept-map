import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { availableParallelism, release, tmpdir } from "node:os";
import { performance } from "node:perf_hooks";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const bookIds = ["1-1", "1-2", "2-4"];
const engines = ["dagre", "elk"];
const widths = ["natural", "30"];
const variants = ["plain", "required", "preferred"];
const warmSamples = 5;
const runner = fileURLToPath(import.meta.url);
const sha = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
const load = (file) => import(pathToFileURL(resolve(file)).href);

function environment() {
  const require = createRequire(resolve("package.json"));
  const packages = JSON.parse(readFileSync("package-lock.json")).packages;
  for (const name of ["@dagrejs/dagre", "elkjs", "zod"]) require.resolve(name);
  return {
    node: process.version,
    platform: process.platform,
    arch: process.arch,
    kernel: release(),
    availableParallelism: availableParallelism(),
    versions: Object.fromEntries(
      ["@dagrejs/dagre", "elkjs", "zod", "typescript"].map((name) => [
        name,
        packages[`node_modules/${name}`].version,
      ]),
    ),
  };
}

async function runCell([id, variant, engineName, width]) {
  const loadStarted = performance.now();
  const { bookMaps, sketchSource, stripGeometry, exampleMaps } = await load(
    "scripts/comparison/maps.mjs",
  );
  const { check, layout, fontTableMeasurer } = await load(
    "dist/layout/index.js",
  );
  const { atWidth } = await load("dist/layout/width.js");
  const engineModule = await load(`dist/layout/${engineName}.js`);
  const engine = engineModule[`${engineName}Engine`];
  const loadMs = performance.now() - loadStarted;

  const manual = bookMaps().find((book) => book.id === id)?.manual;
  const source = manual
    ? variant === "plain"
      ? { ...stripGeometry(manual), layout: { hints: [] } }
      : sketchSource(manual, variant)
    : exampleMaps().find((example) => example.id === id)?.source;
  assert(source);
  assert.equal(typeof engine.place, "function");
  let proposals = 0;
  const wrapped = {
    ...engine,
    place(problem) {
      proposals++;
      return engine.place(problem);
    },
  };
  const widthEm = width === "natural" ? undefined : Number(width);
  const samples = [];
  for (let index = 0; index <= warmSamples; index++) {
    proposals = 0;
    const drops = [];
    const started = performance.now();
    let result;
    let failure;
    try {
      result = await layout(source, wrapped, {
        widthEm,
        onUnsupportedHints: (hints) => drops.push(...hints),
      });
    } catch (error) {
      failure = { kind: error.kind ?? error.name, message: error.message };
    }
    const ms = performance.now() - started;
    if (!result) {
      samples.push({ ms, proposals, failure });
      continue;
    }
    const quality = check(source, result, {
      measureLabel: atWidth(fontTableMeasurer, result, widthEm),
    });
    samples.push({
      ms,
      proposals,
      drops: drops.map(({ kind, reason, path }) => ({ kind, reason, path })),
      drawingHash: sha(result),
      quality: {
        hard: quality.hard,
        routes: quality.routes.length,
        crossings: quality.crossings.count,
        required: quality.constraints.filter(
          ({ strength }) => strength === "required",
        ).length,
        brokenRequired: quality.constraints.filter(
          ({ strength, holds }) => strength === "required" && holds === false,
        ).length,
      },
    });
  }
  return {
    id,
    variant,
    engine: engineName,
    width,
    sourceHash: sha(source),
    loadMs,
    maxRSSKiB: process.resourceUsage().maxRSS,
    samples,
  };
}

const execute = promisify(execFile);
async function child(cwd, command) {
  const temporary = mkdtempSync(resolve(tmpdir(), "epic154-layout-"));
  const output = resolve(temporary, "cell.json");
  try {
    await execute(process.execPath, [runner, ...command], {
      cwd,
      env: { ...process.env, EPIC154_LAYOUT_CELL: output },
    });
    return JSON.parse(readFileSync(output, "utf8"));
  } finally {
    rmSync(temporary, { recursive: true, force: true });
  }
}

function cells() {
  return engines.flatMap((engine) =>
    widths.flatMap((width) =>
      [
        ...bookIds.flatMap((id) => variants.map((variant) => [id, variant])),
        ["relations", "existing-mixed-example"],
      ].map(([id, variant]) => [id, variant, engine, width]),
    ),
  );
}

async function paired(base, head) {
  const paths = [base, head].map((path) => resolve(path));
  const observations = [];
  for (const [index, cell] of cells().entries()) {
    const order = index % 2 === 0 ? [0, 1] : [1, 0];
    const result = [];
    for (const side of order)
      result[side] = await child(paths[side], ["--cell", ...cell]);
    assert.equal(result[0].sourceHash, result[1].sourceHash, cell.join("/"));
    observations.push(result);
  }
  return {
    environment: await Promise.all(
      paths.map((path) => child(path, ["--environment"])),
    ),
    observations,
  };
}

function timing(samples) {
  const durations = samples.map(({ ms }) => ms).sort((a, b) => a - b);
  const quantile = (p) =>
    Number(durations[Math.ceil(durations.length * p) - 1].toFixed(1));
  return { p50: quantile(0.5), p95: quantile(0.95), max: quantile(1) };
}

function outcomes(cell) {
  return cell.samples.map(({ ms: _, ...rest }) => rest);
}

function summary({ observations }) {
  const differences = observations.flatMap(([base, head]) =>
    sha(outcomes(base)) === sha(outcomes(head))
      ? []
      : [[head.id, head.variant, head.engine, head.width]],
  );
  const groups = engines.flatMap((engine) =>
    widths.flatMap((width) => {
      const cells = observations.filter(
        ([cell]) => cell.engine === engine && cell.width === width,
      );
      return [0, 1].map((side) => {
        const cases = cells.map((pair) => pair[side]);
        return {
          engine,
          width,
          side,
          cold: timing(cases.map((cell) => cell.samples[0])),
          warm: timing(cases.flatMap((cell) => cell.samples.slice(1))),
          load: timing(cases.map(({ loadMs: ms }) => ({ ms }))),
          peakRSSKiB: Math.max(...cases.map(({ maxRSSKiB }) => maxRSSKiB)),
        };
      });
    }),
  );
  return { differences, groups };
}

function csv({ observations }) {
  const metrics = [
    "cold_ms",
    "warm_p50_ms",
    "warm_p95_ms",
    "warm_max_ms",
    "import_ms",
    "peak_rss_kib",
    "proposals",
    "failure",
    "hint_drops",
    "hard",
    "routes",
    "crossings",
    "broken_required",
  ];
  const heading = [
    "map",
    "variant",
    "engine",
    "width",
    "outcomes_match",
    ...["base", "head"].flatMap((side) =>
      metrics.map((key) => `${side}_${key}`),
    ),
  ];
  const metricValues = (cell) => {
    const [first, ...warm] = cell.samples;
    const { p50, p95, max } = timing(warm);
    return [
      first.ms.toFixed(1),
      p50,
      p95,
      max,
      cell.loadMs.toFixed(1),
      cell.maxRSSKiB,
      first.proposals,
      first.failure?.kind,
      first.drops?.length,
      first.quality?.hard,
      first.quality?.routes,
      first.quality?.crossings,
      first.quality?.brokenRequired,
    ];
  };
  const rows = observations.map(([base, head]) => [
    head.id,
    head.variant,
    head.engine,
    head.width,
    sha(outcomes(base)) === sha(outcomes(head)),
    ...metricValues(base),
    ...metricValues(head),
  ]);
  return [heading, ...rows].map((row) => row.join(",")).join("\n");
}

const args = process.argv.slice(2);
let value;
if (args[0] === "--cell") value = await runCell(args.slice(1));
else if (args[0] === "--environment") value = environment();
else if (args[0] === "--summary")
  value = summary(JSON.parse(readFileSync(args[1], "utf8")));
else if (args[0] === "--csv")
  value = csv(JSON.parse(readFileSync(args[1], "utf8")));
else {
  assert.equal(args.length, 2, "Pass built BASE and HEAD worktrees");
  value = await paired(...args);
}
const output =
  typeof value === "string" ? value : JSON.stringify(value, null, 2);
if (process.env.EPIC154_LAYOUT_CELL)
  writeFileSync(process.env.EPIC154_LAYOUT_CELL, output);
else console.log(output);
