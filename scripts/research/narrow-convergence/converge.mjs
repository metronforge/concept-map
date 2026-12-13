import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  globSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  unlinkSync,
} from "node:fs";
import {
  check,
  layout as publicLayout,
  fontTableMeasurer,
} from "../../../dist/layout/index.js";
import { dagreEngine } from "../../../dist/layout/dagre.js";
import { elkEngine } from "../../../dist/layout/elk.js";
import { atWidth } from "../../../dist/layout/width.js";
import { SourceMapSchema, ResolvedMapSchema } from "../../../dist/schema.js";
import { bookMaps, stripGeometry } from "../../comparison/maps.mjs";

const cache = ".cache/narrow-convergence";
const file = cache + "/cases.jsonl";
const engines = { dagre: dagreEngine, elk: elkEngine };
const widths = [30, 39, 50, 60];

// Time the layout inside every draw, including refusals. One case per process.
const draws = [];
async function layout(...args) {
  const start = performance.now();
  try {
    return await publicLayout(...args);
  } finally {
    draws.push(performance.now() - start);
  }
}

// Copied verbatim from scripts/research/presentation-scale/reachability.mjs.
function draw(source, engine, size) {
  const measureLabel = atWidth(fontTableMeasurer, { viewBox: [size, 1] }, 1);
  return layout(source, engines[engine], { measureLabel });
}

const mapWidth = (drawing) => drawing.viewBox.at(-2);
async function measure(source, row) {
  const { engine, width } = row;
  const natural = await draw(source, engine, 10.5);
  row.naturalWidth = mapWidth(natural);
  const start = Math.max(10.5, row.naturalWidth / width);
  const sequence = row.sequence;
  sequence.push(start);
  progress(row);
  for (let step = 1; step <= 6; step++) {
    const size = sequence.at(-1);
    const drawing = size === 10.5 ? natural : await draw(source, engine, size);
    const next = mapWidth(drawing) / width;
    sequence.push(next);
    if (Math.abs(next - size) / size < 0.02) {
      row.status = "converged";
      row.fixed = next;
      row.fitsAtNaturalSize = next <= 10.5;
      row.source = source;
      row.natural = natural;
      return;
    }
    if (next > 5 * start || (step === 6 && next > size)) {
      row.status = "diverged";
      return;
    }
    progress(row);
  }
  row.status = "oscillating";
}

function progress(row) {
  // Align the sizes with draw times. The natural drawing can be reused
  // without a draw, including when the next size returns to 10.5.
  const size = row.sequence.at(-1);
  if (size !== 10.5) row.drawSizes.push(size);
}

async function timed(fn) {
  const start = performance.now();
  try {
    const drawing = await fn();
    return { ms: performance.now() - start, drawing };
  } catch (error) {
    return { ms: performance.now() - start, refusal: error.message };
  }
}

async function worker() {
  const { source, engine, width, todayFirst } = JSON.parse(
    readFileSync(0, "utf8"),
  );
  const row = { engine, width, sequence: [], drawSizes: [10.5], drawMs: draws };
  const today = () =>
    timed(() => publicLayout(source, engines[engine], { widthEm: width }));
  if (todayFirst) row.today = await today();
  const truth = await timed(() => measure(source, row));
  row.iterationMs = truth.ms;
  row.drawSizes.length = draws.length;
  if (truth.refusal !== undefined) {
    row.status = "refused";
    row.refusal = truth.refusal;
  } else if (row.naturalWidth <= 10.5 * width) row.status = "fits";
  delete row.source;
  delete row.natural;
  row.today ??= await today();
  if (row.status === "converged") {
    const size = row.fixed;
    const point = await timed(() => draw(source, engine, size));
    row.drawSizes.push(size);
    row.point = point;
    for (const item of [row.today, point]) {
      if (!item.drawing) continue;
      item.textSize = mapWidth(item.drawing) / width;
      item.hard = check(source, item.drawing, { textSize: item.textSize }).hard;
    }
    if (point.drawing && row.today.drawing)
      row.identical =
        JSON.stringify(row.today.drawing) === JSON.stringify(point.drawing);
  }
  process.stdout.write(JSON.stringify(row));
}

function run(item) {
  const start = performance.now();
  const child = spawnSync(process.execPath, [import.meta.filename, "--child"], {
    input: JSON.stringify(item),
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    timeout: 120000,
    killSignal: "SIGKILL",
    stdio: ["pipe", "pipe", "inherit"],
  });
  const seconds = (performance.now() - start) / 1000;
  if (child.error?.code === "ETIMEDOUT")
    return { status: "timeout", seconds: 120 };
  if (child.error) throw child.error;
  if (child.status !== 0) throw new Error("Worker failed on " + item.id);
  return { ...JSON.parse(child.stdout), seconds };
}

function* maps() {
  const paths = globSync("examples/**/map.json", {
    exclude: ["**/node_modules/**"],
  }).sort();
  for (const path of paths) {
    const raw = JSON.parse(readFileSync(path, "utf8"));
    const schema = raw.viewBox ? ResolvedMapSchema : SourceMapSchema;
    yield {
      id: path.slice("examples/".length, -"/map.json".length),
      source: schema.parse(raw),
    };
  }
  for (const { id, manual } of bookMaps())
    yield { id, source: stripGeometry(manual) };
}

function main() {
  const key = (r) => [r.engine, r.width, r.id].join("/");
  const done = new Set(
    existsSync(file)
      ? readFileSync(file, "utf8")
          .split("\n")
          .filter(Boolean)
          .map((line) => key(JSON.parse(line)))
      : [],
  );
  for (const [i, { id, source }] of [...maps()].entries()) {
    for (const [j, engine] of Object.keys(engines).entries()) {
      for (const [k, width] of widths.entries()) {
        const item = { id, engine, width, todayFirst: (i + j + k) % 2 === 0 };
        if (done.has(key(item))) continue;
        const row = { ...item, ...run({ ...item, source }) };
        appendFileSync(file, JSON.stringify(row) + "\n");
        console.log(key(row), row.status, row.seconds.toFixed(3));
      }
    }
  }
}

if (process.argv[2] === "--child") await worker();
else {
  mkdirSync(cache, { recursive: true });
  const lock = cache + "/run.lock";
  writeFileSync(lock, String(process.pid), { flag: "wx" });
  try {
    main();
  } finally {
    unlinkSync(lock);
  }
}
