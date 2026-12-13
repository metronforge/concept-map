import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  cpSync,
  existsSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import {
  check,
  layout,
  fontTableMeasurer,
} from "../../../dist/layout/index.js";
import { atWidth } from "../../../dist/layout/width.js";
import { ResolvedMapSchema, SourceMapSchema } from "../../../dist/schema.js";
import { bookMaps, stripGeometry } from "../../comparison/maps.mjs";

const cache = ".cache/narrow-shapes";
const file = join(cache, "cases.jsonl");
const key = (r) => [r.id, r.engine, r.width, r.variant].join("/");
const read = (path) => readFileSync(path, "utf8");
const rows = (path) => read(path).split("\n").filter(Boolean).map(JSON.parse);
const mapWidth = (drawing) => drawing.viewBox.at(-2);

// A worker handles a single case. Keep the first drawing even on divergence.
const engines = {};
let first;
async function draw(source, engine, size) {
  const measureLabel = atWidth(fontTableMeasurer, { viewBox: [size, 1] }, 1);
  const drawing = await layout(source, engines[engine], { measureLabel });
  first ??= drawing;
  return drawing;
}

function progress(row) {
  // The natural drawing already fits. No further text size is needed.
  if (row.sequence.length === 1 && row.naturalWidth <= 10.5 * row.width)
    row.fits = true;
}

// Copied from scripts/research/narrow-convergence/converge.mjs with the requested 1.5× cap.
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
    if (next > 1.5 * start || (step === 6 && next > size)) {
      row.status = "diverged";
      return;
    }
    progress(row);
  }
  row.status = "oscillating";
}

// Rank by equal centres along the direction of travel, as in sketch-facts.
// Lane boxes can overlap horizontally, so take their span only once.
function diagnose(map) {
  const axis = map.direction === "right" ? 0 : 1;
  const ranks = Map.groupBy(
    Object.values(map.nodes),
    ({ box }) => box[axis] + box[axis + 2] / 2,
  );
  const rank = [...ranks.values()]
    .map((nodes) => ({
      nodes: nodes.length,
      width: nodes.reduce((sum, node) => sum + node.box[2], 0),
    }))
    .sort((a, b) => b.width - a.width || b.nodes - a.nodes)[0];
  const lanes = Object.values(map.lanes);
  const span = lanes.length
    ? Math.max(...lanes.map((l) => l.x + l.w)) -
      Math.min(...lanes.map((l) => l.x))
    : 0;
  const label = Math.max(
    0,
    ...Object.values(map.measurement.labels).map((l) => l.width),
  );
  const width = mapWidth(map);
  return {
    nodes: rank.nodes,
    rankWidth: rank.width,
    rankShare: rank.width / width,
    lanes: lanes.length,
    laneWidth: span,
    laneShare: span / width,
    labelWidth: label,
    labelShare: label / width,
  };
}

async function worker() {
  const { source, engine, width, variant, dist } = JSON.parse(read(0));
  if (variant.includes("P"))
    for (const edge of Object.values(source.edges)) delete edge.label;
  if (variant === "D") source.direction = "down";
  const adapter = await import(
    pathToFileURL(join(dist, "layout", engine + ".js"))
  );
  engines[engine] = adapter[engine + "Engine"];
  const row = { engine, width, sequence: [] };
  const start = performance.now();
  try {
    await measure(source, row);
  } catch (e) {
    return {
      ...row,
      ms: performance.now() - start,
      status: "refused",
      reason: String(e),
    };
  }
  row.ms = performance.now() - start;
  delete row.source;
  delete row.natural;
  if (row.fits) row.status = "fits";
  const win = row.status === "converged";
  if (variant === "base" && !win && !row.fits) row.diagnosis = diagnose(first);
  // Recheck the result at the displayed size, outside the timed test.
  // On a miss the proposed presentation keeps the natural drawing.
  let drawing = first;
  if (win) {
    try {
      drawing = await draw(source, engine, row.fixed);
    } catch (e) {
      return { ...row, redrawRefusal: String(e) };
    }
  }
  const textSize = mapWidth(drawing) / width;
  row.resultWidth = mapWidth(drawing);
  row.pages = textSize / 10.5;
  row.hard = check(source, drawing, { textSize }).hard;
  return row;
}

function run(input) {
  const start = performance.now();
  const child = spawnSync(process.execPath, [import.meta.filename, "--child"], {
    input: JSON.stringify(input),
    encoding: "utf8",
    timeout: 120000,
    killSignal: "SIGKILL",
    stdio: ["pipe", "pipe", "inherit"],
  });
  const seconds = (performance.now() - start) / 1000;
  if (child.error?.code === "ETIMEDOUT")
    return { status: "timeout", seconds: 120 };
  if (child.error) throw child.error;
  if (child.status !== 0) throw new Error("Worker failed on " + key(input));
  return { ...JSON.parse(child.stdout), seconds };
}

function sources() {
  const maps = new Map(
    bookMaps().map(({ id, manual }) => [id, stripGeometry(manual)]),
  );
  for (const path of globSync("examples/**/map.json", {
    exclude: ["**/node_modules/**"],
  })) {
    const raw = JSON.parse(read(path));
    const schema = raw.viewBox ? ResolvedMapSchema : SourceMapSchema;
    maps.set(
      path.slice("examples/".length, -"/map.json".length),
      schema.parse(raw),
    );
  }
  return maps;
}

function minWidth(scratch) {
  const dist = join(scratch, "dist");
  cpSync("dist", dist, { recursive: true });
  symlinkSync(resolve("node_modules"), join(scratch, "node_modules"), "dir");
  writeFileSync(join(scratch, "package.json"), '{"type":"module"}');
  const path = join(dist, "layout", "elk-graph.js");
  const original = read(path);
  const branch = "...(pins.size ? interactiveOptions : {})";
  assert.equal(
    original.split(branch).length,
    2,
    "Expected one ELK root pin decision",
  );
  const strategy =
    '...(pins.size ? interactiveOptions : { "elk.layered.layering.strategy": "MIN_WIDTH" })';
  writeFileSync(path, original.replace(branch, strategy));
  return dist;
}

function batch(copy) {
  const previous = rows(
    process.argv[2] ?? ".cache/narrow-convergence/cases.jsonl",
  );
  const selected = previous.filter((r) =>
    ["converged", "diverged", "oscillating"].includes(r.status),
  );
  assert.equal(
    selected.length,
    171,
    "Supply the complete narrow-convergence cache",
  );
  assert.equal(new Set(selected.map(key)).size, selected.length);
  const maps = sources();
  const done = new Set(existsSync(file) ? rows(file).map(key) : []);
  for (const { id, engine, width, status } of selected) {
    const source = maps.get(id);
    assert.ok(source, id);
    const variants = ["base", "P"];
    if (source.direction === "right") variants.push("D");
    if (engine === "elk") variants.push("W", "PW");
    for (const variant of variants) {
      const item = { id, engine, width, variant };
      if (done.has(key(item))) continue;
      const dist = variant.includes("W") ? copy : resolve("dist");
      const result = run({ ...item, source, dist });
      const record = { ...item, previous: status, ...result };
      appendFileSync(file, JSON.stringify(record) + "\n");
      console.log(key(item), result.status, result.seconds.toFixed(3));
    }
  }
}

function main() {
  const temp = realpathSync(tmpdir());
  assert.ok(
    !(temp + sep).startsWith(realpathSync(".") + sep),
    "Use a temporary directory outside the repository",
  );
  mkdirSync(cache, { recursive: true });
  const lock = join(cache, "run.lock");
  writeFileSync(lock, String(process.pid), { flag: "wx" });
  let scratch;
  try {
    scratch = mkdtempSync(join(temp, "narrow-shapes-"));
    batch(minWidth(scratch));
  } finally {
    if (scratch) rmSync(scratch, { recursive: true, force: true });
    unlinkSync(lock);
  }
}

if (process.argv[2] === "--child")
  process.stdout.write(JSON.stringify(await worker()));
else main();
