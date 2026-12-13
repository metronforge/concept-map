import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  appendFileSync,
  existsSync,
  globSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  bookMaps,
  stripGeometry,
  sketchSource,
} from "../../comparison/maps.mjs";
import { geometryMetrics } from "../../comparison/metrics.mjs";
import { SourceMapSchema, ResolvedMapSchema } from "../../../dist/schema.js";

const cache = ".cache/release-0.7";
const file = cache + "/cases.jsonl";
const key = (r) => [r.path, r.id, r.engine, r.width, r.build].join("/");
const read = (path) => readFileSync(path, "utf8");

// Copied verbatim from scripts/sketches/score.mjs.
function sketchOrder(source, hand, resolved) {
  const rankAxis = source.direction === "right" ? 0 : 1;
  const crossAxis = 1 - rankAxis;
  const centre = (box, axis) => box[axis] + box[axis + 2] / 2;
  const ids = Object.keys(hand.nodes);
  const rank = { matching: 0, pairs: 0 };
  const withinRank = { matching: 0, pairs: 0 };
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const first = hand.nodes[ids[i]].box;
      const second = hand.nodes[ids[j]].box;
      const axis =
        centre(first, rankAxis) === centre(second, rankAxis)
          ? crossAxis
          : rankAxis;
      const count = axis === rankAxis ? rank : withinRank;
      const handOrder = Math.sign(centre(first, axis) - centre(second, axis));
      if (handOrder === 0) continue;
      const drawnOrder = Math.sign(
        centre(resolved.nodes[ids[i]].box, axis) -
          centre(resolved.nodes[ids[j]].box, axis),
      );
      count.pairs++;
      if (drawnOrder === handOrder) count.matching++;
    }
  }
  return {
    rank: { ...rank, share: rank.pairs ? rank.matching / rank.pairs : null },
    withinRank: {
      ...withinRank,
      share: withinRank.pairs ? withinRank.matching / withinRank.pairs : null,
    },
  };
}

async function loadBuild(root) {
  const load = (name) =>
    import(pathToFileURL(resolve(root, "dist/layout", name + ".js")));
  const { layout } = await load("index");
  const { dagreEngine: dagre } = await load("dagre");
  const { elkEngine: elk } = await load("elk");
  return { layout, dagre, elk };
}

async function worker() {
  const { root, engine, width, source, manual } = JSON.parse(read(0));
  const build = await loadBuild(root);
  const options = width === "natural" ? {} : { widthEm: width };
  let drawing;
  const start = performance.now();
  try {
    drawing = await build.layout(source, build[engine], options);
  } catch (error) {
    const ms = performance.now() - start;
    return {
      status: "refused",
      ms,
      errorClass: error.constructor.name,
      message: error.message,
    };
  }
  const ms = performance.now() - start;
  const { hard, crossings, bends } = geometryMetrics(source, drawing);
  const sha256 = createHash("sha256")
    .update(JSON.stringify(drawing))
    .digest("hex");
  return {
    status: "ok",
    ms,
    hard,
    crossings,
    bends,
    sha256,
    ...(manual ? sketchOrder(source, manual, drawing) : {}),
  };
}

function* maps() {
  for (const { id, manual } of bookMaps()) {
    yield { path: "book", id, source: stripGeometry(manual) };
    yield { path: "sketch", id, source: sketchSource(manual), manual };
  }
  for (const name of globSync("examples/**/map.json", {
    exclude: ["**/node_modules/**"],
  }).sort()) {
    const raw = JSON.parse(read(name));
    const schema = raw.viewBox ? ResolvedMapSchema : SourceMapSchema;
    yield {
      path: "example",
      id: name.slice("examples/".length, -"/map.json".length),
      source: schema.parse(raw),
    };
  }
}

function run(input) {
  const child = spawnSync(process.execPath, [import.meta.filename, "--child"], {
    input: JSON.stringify(input),
    encoding: "utf8",
    timeout: 120000,
    killSignal: "SIGKILL",
    stdio: ["pipe", "pipe", "inherit"],
  });
  if (child.error?.code === "ETIMEDOUT")
    return { status: "timeout", seconds: 120 };
  if (child.error) throw child.error;
  if (child.status !== 0) throw new Error("Worker failed on " + key(input));
  return JSON.parse(child.stdout);
}

function compare(old) {
  const builds = { "0.6.12": resolve(old), main: resolve(".") };
  const done = new Set(
    existsSync(file)
      ? read(file)
          .split("\n")
          .filter(Boolean)
          .map((line) => key(JSON.parse(line)))
      : [],
  );
  let index = 0;
  for (const { path, id, source, manual } of maps()) {
    for (const engine of ["dagre", "elk"]) {
      for (const width of ["natural", 39]) {
        const order = Object.keys(builds);
        if (index++ % 2) order.reverse();
        for (const build of order) {
          const item = { path, id, engine, width, build };
          if (done.has(key(item))) continue;
          const result = run({ ...item, root: builds[build], source, manual });
          appendFileSync(file, JSON.stringify({ ...item, ...result }) + "\n");
          console.log(key(item), result.status, result.ms?.toFixed(1));
        }
      }
    }
  }
}

if (process.argv[2] === "--child")
  process.stdout.write(JSON.stringify(await worker()));
else {
  const old = process.argv[2];
  if (!old) throw new Error("Supply the path to the built v0.6.12 worktree");
  await loadBuild(old);
  mkdirSync(cache, { recursive: true });
  const lock = cache + "/run.lock";
  writeFileSync(lock, String(process.pid), { flag: "wx" });
  try {
    compare(old);
  } finally {
    unlinkSync(lock);
  }
}
