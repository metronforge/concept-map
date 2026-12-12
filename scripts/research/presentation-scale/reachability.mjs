import { layout, fontTableMeasurer } from "../../../dist/layout/index.js";
import { dagreEngine } from "../../../dist/layout/dagre.js";
import { elkEngine } from "../../../dist/layout/elk.js";
import { atWidth } from "../../../dist/layout/width.js";
import {
  bookMaps,
  sketchSource,
  stripGeometry,
} from "../../comparison/maps.mjs";

const {
  appendFileSync,
  existsSync,
  globSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} = process.getBuiltinModule("node:fs");
const cache = ".cache/presentation-scale";
const engines = { dagre: dagreEngine, elk: elkEngine };
const widths = [30, 39, 50, 60];
const stages = ["plain", "sketch", "mixed"];
const directions = ["authored", "flipped"];
const file = (engine, width, suffix = "") =>
  `${cache}/reachability-${engine}-${width}${suffix}.jsonl`;

// The source-only examples have no hand boxes. Freeze one natural reference
// for both engines and directions, retaining any authored pin locations.
async function input(id) {
  const book = bookMaps().find((map) => map.id === id);
  if (book) return book.manual;
  const manual = await layout(
    JSON.parse(readFileSync(`examples/${id}/map.json`)),
    dagreEngine,
  );
  delete manual.measurement;
  return manual;
}

function sourceFor(manual, stage, direction, control) {
  if (control === "book-sketch") return sketchSource(manual);
  const source =
    stage === "plain" ? stripGeometry(manual) : sketchSource(manual);
  if (stage !== "plain") {
    // sketchSource appends one pin per node. Keep the first pin for each.
    const pinned = new Set();
    source.layout.hints = source.layout.hints.filter((hint) => {
      if (hint.kind !== "pin") return true;
      if (pinned.has(hint.node)) return false;
      pinned.add(hint.node);
      return true;
    });
    if (stage === "mixed") {
      const first = Object.keys(source.nodes)[0];
      source.layout.hints.find(
        (hint) => hint.kind === "pin" && hint.node === first,
      ).strength = "required";
    }
  }
  if (direction === "flipped")
    source.direction = source.direction === "right" ? "down" : "right";
  for (const scenario of source.scenarios)
    scenario.display.nodeBadges = control !== "badges-off";
  if (control === "callouts-off") source.callouts = {};
  return source;
}

// A one-em viewport of width s supplies exactly the requested text floor.
function draw(source, engine, size) {
  const measureLabel = atWidth(fontTableMeasurer, { viewBox: [size, 1] }, 1);
  return layout(source, engines[engine], { measureLabel });
}

const mapWidth = (drawing) => drawing.viewBox.at(-2);

// Persist the sequence as it grows so a killed worker still leaves observations.
function progress(row) {
  writeFileSync(1, JSON.stringify(row) + "\n");
}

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

function readCases(path) {
  if (!existsSync(path)) return [];
  const rows = readFileSync(path, "utf8")
    .split("\n")
    .filter(Boolean)
    .map(JSON.parse);
  if (rows.some((row) => !row.sequence))
    throw new Error("Move old fit results out of the input path: " + path);
  return rows;
}

async function worker(row) {
  const { id, stage, direction, control } = row;
  try {
    const manual = await input(id);
    await measure(sourceFor(manual, stage, direction, control), row);
  } catch (error) {
    if (!error.kind) throw error;
    row.status = "failed";
    row.error = { kind: error.kind, message: error.message };
  }
  progress(row);
}

function timedCase(row) {
  const { openSync, closeSync, unlinkSync } =
    process.getBuiltinModule("node:fs");
  const output = `${cache}/case-${process.pid}.tmp`;
  const fd = openSync(output, "w");
  try {
    const start = performance.now();
    const child = process
      .getBuiltinModule("node:child_process")
      .spawnSync(
        process.execPath,
        [process.argv[1], "--case", JSON.stringify(row)],
        {
          timeout: 120000,
          killSignal: "SIGKILL",
          stdio: ["ignore", fd, "inherit"],
        },
      );
    const seconds = (performance.now() - start) / 1000;
    const records = readFileSync(output, "utf8").split("\n");
    // Only complete lines are safe to read after a timeout.
    const last = records.at(-2);
    if (child.error?.code === "ETIMEDOUT")
      return {
        ...(last ? JSON.parse(last) : row),
        status: "timeout",
        seconds: 120,
      };
    if (child.error) throw child.error;
    if (child.status !== 0)
      throw new Error("Child exit " + (child.signal ?? child.status));
    return { ...JSON.parse(last), seconds };
  } finally {
    closeSync(fd);
    unlinkSync(output);
  }
}

function run(engine, width, control) {
  const destination = file(engine, width, control ? "-" + control : "");
  const key = (r) => [r.id, r.direction, r.stage].join("/");
  const done = new Set(readCases(destination).map(key));
  const ids = bookMaps().map((map) => map.id);
  if (control !== "book-sketch")
    ids.push(
      ...globSync("examples/*/map.json")
        .sort()
        .map((path) => path.split("/")[1]),
    );
  for (const id of values.map ?? [])
    if (!ids.includes(id)) throw new Error("Unknown map " + id);
  const controlStage = control === "book-sketch" ? "sketch" : "plain";
  let added = 0;
  for (const id of ids) {
    if (values.map && !values.map.includes(id)) continue;
    for (const direction of control ? ["authored"] : directions) {
      for (const stage of control ? [controlStage] : stages) {
        const row = {
          id,
          engine,
          width,
          direction,
          stage,
          control,
          sequence: [],
        };
        if ((values.stage && stage !== values.stage) || done.has(key(row)))
          continue;
        // Leave a full two minutes for the last child and time to flush output.
        if (performance.now() > 475000) {
          console.log("Resume this batch with the same command");
          process.exitCode = 75;
          return;
        }
        console.log(engine, width, key(row));
        const result = timedCase(row);
        appendFileSync(destination, JSON.stringify(result) + "\n");
        added++;
      }
    }
  }
  console.log(engine, width, "existing", done.size, "added", added);
}

function median(values) {
  if (!values.length) return null;
  const sorted = values.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function summarize() {
  for (const engine of Object.keys(engines)) {
    for (const width of widths) {
      const rows = readCases(file(engine, width));
      for (const direction of directions) {
        for (const stage of stages) {
          const group = rows.filter(
            (r) => r.direction === direction && r.stage === stage,
          );
          const times = group.map((r) => r.seconds);
          const count = (status) =>
            group.filter((r) => r.status === status).length;
          console.log(
            engine,
            width,
            direction,
            stage,
            count("converged"),
            "fits at natural size",
            group.filter((r) => r.fitsAtNaturalSize).length,
            "unreachable",
            count("diverged"),
            "undecided",
            count("oscillating"),
            "failed",
            count("failed"),
            "unreachable-unknown",
            count("timeout"),
            "seconds",
            median(times)?.toFixed(3),
            Math.max(...times).toFixed(3),
            "timeouts",
            group
              .filter((r) => r.status === "timeout")
              .map((r) => r.id)
              .join(","),
          );
        }
      }
    }
  }
}

const { values } = process.getBuiltinModule("node:util").parseArgs({
  options: {
    engine: { type: "string" },
    width: { type: "string" },
    control: { type: "string" },
    summary: { type: "boolean" },
    stage: { type: "string" },
    map: { type: "string", multiple: true },
    case: { type: "string" },
  },
});
if (values.stage && !stages.includes(values.stage))
  throw new Error("Unknown stage");
if (values.case) await worker(JSON.parse(values.case));
else if (values.summary) summarize();
else {
  const { engine, control } = values;
  const width = Number(values.width);
  if (!Object.hasOwn(engines, engine) || !widths.includes(width))
    throw new Error("Supply --engine dagre|elk --width 30|39|50|60");
  if (
    control &&
    (width !== 39 ||
      (control !== "book-sketch" &&
        (engine !== "dagre" ||
          !["callouts-off", "badges-off"].includes(control))))
  )
    throw new Error(
      "Use book-sketch at 39 em or badges-off/callouts-off at dagre 39 em",
    );
  // A concurrent stage could otherwise start from an outdated set of keys.
  // Use a single writer per JSONL, even when two filters overlap.
  mkdirSync(cache, { recursive: true });
  const lock = file(engine, width, control ? "-" + control : "") + ".lock";
  writeFileSync(lock, String(process.pid), { flag: "wx" });
  try {
    run(engine, width, control);
  } finally {
    process.getBuiltinModule("node:fs").unlinkSync(lock);
  }
}
