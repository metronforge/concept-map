import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { getCallSites } from "node:util";
import { SourceMapSchema } from "../../../dist/schema.js";
import {
  bookMaps,
  sketchSource,
  stripGeometry,
} from "../../comparison/maps.mjs";

const cache = resolve(".cache/placement-tail");
const [mode, set, engine, id, dist] = process.argv.slice(2);
const args = { set };
const json = (path) => JSON.parse(readFileSync(path, "utf8"));

// Set builders copied verbatim from scripts/research/placement-modes/modes.mjs.
// Verbatim generator from issue #399.
// prettier-ignore
function synth(n, k, seed, direction) {
  let s = seed;
  const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  const per = 6, nodes = {}, edges = {}, hints = [];
  for (let i = 0; i < n; i++) nodes[`n${i}`] = { label: `Node ${i}`, layer: "l" };
  for (let i = per; i < n; i++) {
    const p = Math.floor(i / per) * per - per + Math.floor(rnd() * per);
    edges[`e${i}`] = { from: `n${p}`, to: `n${i}` };
  }
  for (let j = 0; j < k; j++) {
    const a = Math.floor(rnd() * n), b = Math.floor(rnd() * n);
    if (a === b) continue;
    hints.push(rnd() < 0.5
      ? { kind: "align", nodes: [`n${a}`, `n${b}`], same: rnd() < 0.5 ? "x" : "y", strength: "required" }
      : { kind: "relation", node: `n${a}`, side: ["left", "right", "above", "below"][Math.floor(rnd() * 4)], of: `n${b}`, gap: 48, strength: "required" });
  }
  return { format: 3, id: `s${n}-${k}-${seed}`, title: "s", direction, layers: { l: { label: "L" } }, nodes, edges, layout: { hints },
    scenarios: [{ id: "a", label: "A", steps: [{ id: "a", title: "A", text: "A", show: ["n0"], edges: [] }] }] };
}

// sizeOrder and factsFor copied verbatim from scripts/research/sketch-facts/facts.mjs.
function sizeOrder(hand, drawn, index) {
  const ids = Object.keys(hand.nodes);
  const delta = (map, a, b) =>
    map.nodes[a].box[index] - map.nodes[b].box[index];
  let pairs = 0;
  let matching = 0;
  for (const [i, a] of ids.entries()) {
    for (const b of ids.slice(i + 1)) {
      const diff = delta(hand, a, b);
      if (Math.abs(diff) < 1) continue;
      pairs++;
      if (Math.sign(diff) === Math.sign(delta(drawn, a, b))) matching++;
    }
  }
  return { matching, pairs, share: pairs ? matching / pairs : null };
}

function factsFor(hand) {
  const axis = hand.direction === "right" ? 0 : 1;
  const cross = 1 - axis;
  const strength = "preferred";
  const centre = (node, i) => {
    const { box } = hand.nodes[node];
    return box[i] + box[i + 2] / 2;
  };
  const pins = Object.keys(hand.nodes).map((node) => ({
    kind: "pin",
    node,
    at: [centre(node, 0), centre(node, 1)],
    strength,
  }));
  const ranks = Map.groupBy(Object.keys(hand.nodes), (node) =>
    centre(node, axis),
  );
  const hints = [];
  const counts = {
    ranks: ranks.size,
    sameRank: 0,
    within: 0,
    edges: 0,
    sides: 0,
    widths: sizeOrder(hand, hand, 2).pairs,
    heights: sizeOrder(hand, hand, 3).pairs,
  };
  function relate(of, node, i) {
    hints.push({
      kind: "relation",
      node,
      side: i === 0 ? "right" : "below",
      of,
      strength,
    });
  }
  for (const nodes of ranks.values()) {
    if (nodes.length < 2) continue;
    hints.push({ kind: "sameRank", nodes, strength });
    counts.sameRank++;
    const ordered = nodes.toSorted(
      (a, b) => centre(a, cross) - centre(b, cross),
    );
    for (let i = 1; i < ordered.length; i++) {
      relate(ordered[i - 1], ordered[i], cross);
      counts.within++;
    }
  }
  for (const { from, to } of Object.values(hand.edges)) {
    const delta = centre(to, axis) - centre(from, axis);
    if (delta === 0) continue;
    if (delta > 0) relate(from, to, axis);
    else relate(to, from, axis);
    counts.edges++;
    if (centre(from, cross) !== centre(to, cross)) counts.sides++;
  }
  return { hints, pins, counts };
}

const books = bookMaps();
const seeds = Array.from({ length: 10 }, (_, i) => String(i + 1));
const ids = args.set === "random" ? seeds : books.map((m) => m.id);

function input(id) {
  if (args.set === "random") {
    const { format, direction } = json("examples/relations/map.json");
    return SourceMapSchema.parse({
      ...synth(100, 3, Number(id), direction),
      format,
    });
  }
  const { manual } = books.find((m) => m.id === id);
  if (args.set === "sketch") return sketchSource(manual);
  const source = stripGeometry(manual);
  const { hints, pins } = factsFor(manual);
  return SourceMapSchema.parse({
    ...source,
    layout: {
      ...source.layout,
      hints: [...(source.layout?.hints ?? []), ...hints, ...pins],
    },
  });
}

// Wrap the declarations, including local calls (adapter.place calls the
// adapter's layout implementation directly). Fail if the build changes.
const phases = [
  "engine",
  "placeRelations",
  "placeSketch",
  "routeChannelLayout",
  "placeAnnotations",
];
function instrument(dir) {
  function edit(module, from, to) {
    const path = join(dir, "layout", module + ".js");
    const source = readFileSync(path, "utf8");
    assert.equal(source.split(from).length, 2, "Check patch site: " + from);
    writeFileSync(
      path,
      source.replace(from, () => to),
    );
  }
  function wrap(module, name, key = name, isAsync = false) {
    const kind = isAsync ? "async function " : "function ";
    const timer = isAsync
      ? "asyncPhase"
      : phases.includes(key)
        ? "syncPhase"
        : "measureCall";
    edit(
      module,
      `${kind}${name}(`,
      `${kind}${name}(...args) { return globalThis.${timer}('${key}', original_${name}, args); }\n` +
        `${kind}original_${name}(`,
    );
  }
  wrap("dagre", "layoutDagre", "engine", true);
  wrap("elk", "layoutElk", "engine", true);
  wrap("place-relations", "placeRelations");
  wrap("place-sketch", "placeSketch", "placeSketch", true);
  wrap("route/channel-layout", "routeChannelLayout");
  wrap("stages/placement", "placeAnnotations");
  wrap("relations/axis-point", "placeModel");
  wrap("math/cycle-witness", "cycleWitness");
  wrap("math/state-place", "placeInState");
  wrap("math/state-place", "explainInState");
  wrap("math/exact-simplex", "solveLp");
  for (const name of ["solve", "restore", "selectRelations"])
    wrap("relation-selection", name);
  edit(
    "relation-selection",
    "rollback() {",
    "rollback() { return globalThis.measureCall('rollback', () => {",
  );
  edit("relation-selection", "return hint;", "return hint; }, []);");
}

// Charge wall time to the outermost named phase, including async waits.
// Keep inclusive totals too, so a zero outermost total can be explained.
function timers() {
  const outer = Object.fromEntries(phases.map((k) => [k, 0]));
  const calls = {};
  function add(key, ms) {
    const stat = (calls[key] ??= { n: 0, ms: 0, max: 0 });
    stat.n++;
    stat.ms += ms;
    stat.max = Math.max(stat.max, ms);
  }
  let depth = 0;
  function stop(key, start) {
    const ms = performance.now() - start;
    add(key, ms);
    if (--depth === 0) outer[key] += ms;
  }
  globalThis.syncPhase = (key, fn, params) => {
    depth++;
    const start = performance.now();
    try {
      return fn(...params);
    } finally {
      stop(key, start);
    }
  };
  globalThis.asyncPhase = async (key, fn, params) => {
    depth++;
    const start = performance.now();
    try {
      return await fn(...params);
    } finally {
      stop(key, start);
    }
  };

  const active = new Set();
  let route;
  globalThis.measureCall = (key, fn, params) => {
    if (key === "placeModel") route = "flow";
    if (key === "placeInState" && active.has("placeModel")) route = "exact";
    const start = performance.now();
    active.add(key);
    let value;
    try {
      value = fn(...params);
      return value;
    } finally {
      const elapsed = performance.now() - start;
      active.delete(key);
      add(key, elapsed);
      if (key === "cycleWitness" && value) route = "cycle";
      if (key === "placeModel") add(route, elapsed);
      if (key === "rollback" && value) add("dropped", elapsed);
      if (key === "solve" && !active.has("restore"))
        add(active.has("selectRelations") ? "trial" : "sideRetry", elapsed);
      if (key === "placeInState" && !active.has("placeModel")) {
        add("direct", elapsed);
        const caller = getCallSites(20).find((f) =>
          ["selectionFailure", "classify"].includes(f.functionName),
        );
        add(caller?.functionName ?? "otherDirect", elapsed);
      }
    }
  };
  return { outer, calls };
}

async function measure() {
  const source = input(id);
  const load = (name) =>
    import(pathToFileURL(join(dist, "layout", name + ".js")));
  const { layout } = await load("index");
  const adapter = (await load(engine))[engine + "Engine"];
  const data = mode === "time" ? timers() : {};
  const startUs = Number(process.hrtime.bigint() / 1000n);
  let result;
  try {
    await layout(source, adapter);
    result = { status: "ok" };
  } catch (error) {
    result = { status: "refused", error: error.name, message: error.message };
  }
  const endUs = Number(process.hrtime.bigint() / 1000n);
  const ms = (endUs - startUs) / 1000;
  if (data.outer)
    data.outer.other =
      ms - Object.values(data.outer).reduce((a, b) => a + b, 0);
  process.stdout.write(
    JSON.stringify({ ...result, seconds: ms / 1000, startUs, endUs, ...data }),
  );
}

function run(phase, dir, item) {
  const profile =
    phase === "profile"
      ? [
          "--cpu-prof",
          "--cpu-prof-dir=" + cache,
          "--cpu-prof-name=" + item.key + ".cpuprofile",
        ]
      : [];
  const child = spawnSync(
    process.execPath,
    [
      ...profile,
      import.meta.filename,
      phase,
      item.set,
      item.engine,
      item.id,
      dir,
    ],
    {
      timeout: 120000,
      killSignal: "SIGKILL",
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  if (child.error?.code === "ETIMEDOUT")
    return { status: "timeout", seconds: 120 };
  if (child.error) throw child.error;
  assert.equal(child.status, 0, "Worker failed: " + item.key);
  return JSON.parse(child.stdout);
}

function batch(phase, dir, items) {
  const file = join(cache, phase + ".jsonl");
  const previous = existsSync(file)
    ? readFileSync(file, "utf8")
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line))
    : [];
  const saved = new Map(previous.map((row) => [row.key, row]));
  return items.map((item) => {
    if (saved.has(item.key)) return saved.get(item.key);
    const row = { ...item, ...run(phase, dir, item) };
    appendFileSync(file, JSON.stringify(row) + "\n");
    console.log(phase, row.key, row.status, row.seconds.toFixed(3));
    return row;
  });
}

function main() {
  const items = [];
  for (const set of ["facts", "random"])
    for (const engine of ["dagre", "elk"])
      for (const id of set === "facts" ? ids : seeds)
        items.push({ set, engine, id, key: [set, engine, id].join("-") });
  mkdirSync(cache, { recursive: true });
  const temp = realpathSync(tmpdir());
  assert.ok(
    !(temp + sep).startsWith(realpathSync(".") + sep),
    "Use a temporary directory outside the repository",
  );
  const scratch = mkdtempSync(join(temp, "placement-tail-"));
  try {
    const copy = join(scratch, "dist");
    cpSync("dist", copy, { recursive: true });
    symlinkSync(resolve("node_modules"), join(scratch, "node_modules"), "dir");
    writeFileSync(join(scratch, "package.json"), '{"type":"module"}');
    instrument(copy);
    const measured = batch("time", copy, items);
    // Exclude censored times and profile only the unmodified build.
    const slowest = measured
      .filter((r) => r.status !== "timeout")
      .sort((a, b) => b.seconds - a.seconds)
      .slice(0, 5);
    batch(
      "profile",
      resolve("dist"),
      slowest.map(({ key, engine, set, id }) => ({ key, engine, set, id })),
    );
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

if (mode) await measure();
else main();
