import {
  bookMaps,
  sketchSource,
  stripGeometry,
} from "../../comparison/maps.mjs";

const {
  readFileSync,
  writeFileSync,
  mkdirSync,
  appendFileSync,
  existsSync,
  openSync,
  closeSync,
  unlinkSync,
} = process.getBuiltinModule("node:fs");
const { values } = process.getBuiltinModule("node:util").parseArgs({
  options: {
    engine: { type: "string" },
    width: { type: "string" },
    scores: { type: "string" },
    against: { type: "string" },
    stage: { type: "string", default: "sketch" },
    map: { type: "string", multiple: true },
    case: { type: "string" },
  },
});
const { engine, scores, stage } = values;
if (
  !["plain", "sketch", "mixed"].includes(stage) ||
  (scores && stage !== "sketch")
)
  throw new Error("Scores apply to the sketch stage only");
const widthEm = values.width === undefined ? undefined : Number(values.width);
if (
  !["dagre", "elk"].includes(engine) ||
  (widthEm !== undefined && widthEm !== 39)
)
  throw new Error("Use --engine dagre|elk and optionally --width 39");
const mode = widthEm === undefined ? "raw" : "narrow";
const cache = ".cache/presentation-scale";
const maps = bookMaps().filter(
  ({ id }) => !values.map || values.map.includes(id),
);
const read = (path) => JSON.parse(readFileSync(path, "utf8"));

// Count requests at the point where the public layout creates the measurer.
// Observe the caller in memory. Leave all arguments and return values intact.
function traceWidths() {
  const { registerHooks } = process.getBuiltinModule("node:module");
  const target = new URL("../../../dist/layout/width.js", import.meta.url).href;
  const calls = [];
  globalThis.recordWidthRequest = (width, stack) => {
    if (width === undefined) return;
    const caller = stack.split("\n")[2].match(/\/layout\/([^/]+)\.js:(\d+):/);
    if (!caller) throw new Error(stack);
    calls.push(`${caller[1]}:${caller[2]}`);
  };
  registerHooks({
    load(url, context, nextLoad) {
      const result = nextLoad(url, context);
      if (url !== target) return result;
      const source = Buffer.from(result.source).toString("utf8");
      const signature = "export function atWidth(measurer, map, widthEm) {";
      if (!source.includes(signature))
        throw new Error("Check atWidth signature");
      return {
        ...result,
        source: source.replace(
          signature,
          signature +
            "\n    globalThis.recordWidthRequest(widthEm, new Error().stack);",
        ),
      };
    },
  });
  return calls;
}

function metrics(row) {
  const result = engine === "dagre" ? row.preferredDagre : row.preferredElk;
  return {
    hard: result.hardDefects,
    crossings: result.crossings,
    bends: result.bends,
    distance: result.pinDistance.afterTranslation.mean,
    rank: result.sketchOrder.rank.matching,
    within: result.sketchOrder.withinRank.matching,
  };
}

function compare(id) {
  const before = metrics(
    read(`docs/evidence/sketches/solver/${engine}/${mode}/${id}.json`),
  );
  const after = metrics(
    read(`${cache}/${scores}/${engine}/${mode}/${id}.json`),
  );
  return Object.fromEntries(
    Object.keys(before).map((key) => [key, after[key] - before[key]]),
  );
}

function reachability() {
  const suffix = stage === "sketch" ? "-book-sketch" : "";
  const path = `${cache}/reachability-${engine}-39${suffix}.jsonl`;
  const rows = readFileSync(path, "utf8").trim().split("\n").map(JSON.parse);
  return new Map(
    rows
      .filter((r) => r.direction === "authored" && r.stage === stage)
      .map((row) => [
        row.id,
        row.status === "diverged"
          ? false
          : row.status === "converged"
            ? true
            : null,
      ]),
  );
}

async function measure(id) {
  const { manual } = maps.find((map) => map.id === id);
  const source =
    stage === "plain" ? stripGeometry(manual) : sketchSource(manual);
  if (stage !== "sketch")
    for (const scenario of source.scenarios) scenario.display.nodeBadges = true;
  if (stage === "mixed") source.layout.hints[0].strength = "required";
  const calls = traceWidths();
  const { layout } = await import("../../../dist/layout/index.js");
  const adapter =
    engine === "dagre"
      ? (await import("../../../dist/layout/dagre.js")).dagreEngine
      : (await import("../../../dist/layout/elk.js")).elkEngine;
  await layout(source, adapter, { widthEm });
  const counts = {};
  for (const site of calls) counts[site] = (counts[site] ?? 0) + 1;
  return { counts };
}

function timedDecision(row) {
  const tmp = `${cache}/decision-${process.pid}.tmp`;
  const fd = openSync(tmp, "w");
  try {
    const start = performance.now();
    const child = process
      .getBuiltinModule("node:child_process")
      .spawnSync(
        process.execPath,
        [process.argv[1], ...process.argv.slice(2), "--case", row.id],
        {
          timeout: 120000,
          killSignal: "SIGKILL",
          stdio: ["ignore", fd, "inherit"],
        },
      );
    const seconds = (performance.now() - start) / 1000;
    if (child.error?.code === "ETIMEDOUT")
      return { ...row, status: "timeout", seconds: 120 };
    if (child.error) throw child.error;
    if (child.status !== 0)
      throw new Error("Child exit " + (child.signal ?? child.status));
    return {
      ...row,
      status: "ok",
      seconds,
      ...JSON.parse(readFileSync(tmp, "utf8")),
    };
  } finally {
    closeSync(fd);
    unlinkSync(tmp);
  }
}

function summarize(rows) {
  const total = {};
  const unreachable = {};
  for (const row of rows) {
    for (const [site, count] of Object.entries(row.counts ?? {})) {
      total[site] = (total[site] ?? 0) + count;
      if (row.reachable === false)
        unreachable[site] = (unreachable[site] ?? 0) + count;
    }
  }
  console.log(engine, mode, { total, unreachable });
}

mkdirSync(cache, { recursive: true });
const trace = `${cache}/decisions-${engine}-${mode}-${stage}.jsonl`;
function readRows(path) {
  return existsSync(path)
    ? readFileSync(path, "utf8").split("\n").filter(Boolean).map(JSON.parse)
    : [];
}

// Q3 compares with the committed scores. For Q4 subtract the saved Q3
// differences so changes caused by the new judging rule cancel out.
function printChanges(previous) {
  const control =
    values.against &&
    new Map(
      readRows(`${cache}/${values.against}-${engine}-${mode}.jsonl`).map(
        (row) => [row.id, row.delta],
      ),
    );
  for (const { id, reachable, delta, status } of previous) {
    if (status === "timeout") console.log(id, "unreachable-unknown");
    if (!delta || (values.map && !values.map.includes(id))) continue;
    const differences = Object.entries(delta).map(([metric, value]) =>
      control ? value - control.get(id)[metric] : value,
    );
    if (differences.some((value) => value !== 0))
      console.log(id, reachable, ...differences);
  }
}

function run() {
  const destination = scores
    ? `${cache}/${scores}-${engine}-${mode}.jsonl`
    : trace;
  const previous = readRows(destination);
  const timeouts = new Set(
    scores
      ? readRows(`${cache}/${scores}/${engine}/${mode}/times.jsonl`)
          .filter((row) => row.status === "timeout")
          .map((row) => row.id)
      : [],
  );
  const done = new Set(previous.map((r) => r.id));
  const reachable = widthEm === undefined ? undefined : reachability();
  for (const { id } of maps) {
    if (done.has(id)) continue;
    if (performance.now() > 475000) process.exit(75);
    const key = {
      id,
      engine,
      width: widthEm ?? "natural",
      direction: "authored",
      stage,
      reachable: reachable ? (reachable.get(id) ?? null) : true,
    };
    const row = timeouts.has(id)
      ? { ...key, status: "timeout", seconds: 120 }
      : timedDecision(key);
    appendFileSync(destination, JSON.stringify(row) + "\n");
    previous.push(row);
  }
  if (!scores) return summarize(previous);
  printChanges(previous);
}

if (
  [scores, values.against].some(
    (name) => name !== undefined && !/^[a-z0-9-]+$/.test(name),
  )
)
  throw new Error("Expected a score directory name");
if (values.case) {
  const result = scores
    ? { delta: compare(values.case) }
    : await measure(values.case);
  writeFileSync(1, JSON.stringify(result));
} else run();
