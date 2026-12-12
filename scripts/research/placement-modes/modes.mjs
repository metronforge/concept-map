import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  renameSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { getCallSites, parseArgs } from "node:util";
import { SourceMapSchema } from "../../../dist/schema.js";
import {
  bookMaps,
  sketchSource,
  stripGeometry,
} from "../../comparison/maps.mjs";

const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const cache = ".cache/placement-modes";
const engines = ["dagre", "elk"];
const { values: args } = parseArgs({
  options: {
    dist: { type: "string" },
    phase: { type: "string" },
    set: { type: "string" },
    engine: { type: "string" },
    map: { type: "string", multiple: true, default: [] },
    child: { type: "boolean" },
  },
});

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

function file(phase, engine, id) {
  return join(cache, phase, `${args.set}-${engine}-${id}.json`);
}

function slowest() {
  const cases = engines.flatMap((engine) =>
    ids.map((id) => json(file("before", engine, id))),
  );
  return cases
    .filter((row) => row.status !== "timeout")
    .sort((a, b) => b.ms - a.ms)[0];
}

async function measure(engine, id) {
  const source = input(id);
  const root = ["trace", "after"].includes(args.phase)
    ? join(args.dist, args.phase)
    : "dist";
  const load = (name) =>
    import(pathToFileURL(resolve(root, "layout", name + ".js")));
  const { layout } = await load("index");
  const adapter = (await load(engine))[engine + "Engine"];
  const calls = file("trace", engine, id) + ".jsonl";
  if (args.phase === "trace") installTrace(calls);
  const start = performance.now();
  let drawn, result;
  try {
    drawn = await layout(source, adapter);
    result = { status: "ok", ms: performance.now() - start };
  } catch (error) {
    result = {
      status: "refused",
      ms: performance.now() - start,
      error: error.name,
      message: error.message,
    };
  }
  if (drawn && args.phase !== "profile") {
    const bytes = JSON.stringify(drawn);
    if (args.phase === "before") result.drawing = bytes;
    else {
      const before = json(file("before", engine, id));
      result.identical =
        before.status === "ok" ? before.drawing === bytes : null;
    }
  }
  if (args.phase === "trace") result.trace = calls;
  if (args.phase === "after") result.cycles = globalThis.cycleAnswers ?? 0;
  return result;
}

function runCase(engine, id) {
  const { phase, set } = args;
  const output = file(phase, engine, id);
  if (existsSync(output)) return;
  if (process.uptime() > 475) {
    console.error("Repeat the same command to resume.");
    process.exit(75);
  }
  if (
    ["trace", "after"].includes(phase) &&
    !existsSync(file("before", engine, id))
  )
    throw new Error("Run before first");
  const profile =
    phase === "profile"
      ? [
          "--cpu-prof",
          `--cpu-prof-dir=${resolve(cache)}`,
          `--cpu-prof-name=${set}.cpuprofile`,
        ]
      : [];
  const start = performance.now();
  const run = spawnSync(
    process.execPath,
    [
      ...profile,
      import.meta.filename,
      "--child",
      "--engine",
      engine,
      "--set",
      set,
      "--map",
      id,
      "--dist",
      args.dist,
      "--phase",
      phase,
    ],
    { stdio: "inherit", timeout: 120000, killSignal: "SIGKILL" },
  );
  const seconds = (performance.now() - start) / 1000;
  let result;
  if (run.error?.code === "ETIMEDOUT")
    result = { status: "timeout", seconds: 120 };
  else {
    if (run.error) throw run.error;
    if (run.status !== 0)
      throw new Error(`Worker stopped: ${run.signal ?? run.status}`);
    result = { ...json(output + ".tmp"), seconds };
  }
  writeFileSync(
    output + ".tmp",
    JSON.stringify({ set, engine, id, phase, ...result }),
  );
  renameSync(output + ".tmp", output);
  console.log(
    set,
    engine,
    id,
    phase,
    result.status,
    result.seconds.toFixed(2),
    result.identical ?? "",
    result.cycles ?? "",
  );
}

async function main() {
  if (!args.dist) throw new Error("Specify --dist outside the repository");
  if (args.phase === "prepare") return prepare();
  if (
    !["trace", "before", "after", "profile"].includes(args.phase) ||
    !["random", "sketch", "facts"].includes(args.set)
  )
    throw new Error(
      "Use --phase before|trace|after|profile --set sketch|facts|random",
    );
  mkdirSync(join(cache, args.phase), { recursive: true });
  if (args.phase === "profile" && !args.child) {
    const { engine, id } = slowest();
    return runCase(engine, id);
  }
  if (
    !engines.includes(args.engine) ||
    args.map.some((id) => !ids.includes(id))
  )
    throw new Error("Specify --engine dagre|elk and valid map ids or seeds");
  if (args.child) {
    const [id] = args.map;
    const result = await measure(args.engine, id);
    writeFileSync(
      file(args.phase, args.engine, id) + ".tmp",
      JSON.stringify(result),
    );
    return;
  }
  for (const id of ids)
    if (!args.map.length || args.map.includes(id)) runCase(args.engine, id);
}

// A single synchronous call stack per layout. Save completed calls even if a
// later solve hits the worker deadline. Timed comparisons use neither hook.
function installTrace(path) {
  writeFileSync(path, "");
  const stack = [];
  let sequence = 0;
  globalThis.pmRows = new WeakMap();
  globalThis.pmTrace = (name, run, params) => {
    const parent = stack.at(-1);
    const frames = getCallSites(64).filter((f) =>
      f.scriptName.includes("/layout/"),
    );
    const caller = [];
    for (const f of frames) {
      const module = f.scriptName.split("/layout/").at(-1);
      if (!f.functionName.startsWith("raw_"))
        caller.push(`${module}:${f.lineNumber} ${f.functionName}`);
      if (!module.startsWith("math/") && !module.startsWith("relations/"))
        break;
    }
    const rows =
      name === "placeModel" ? params[1].rows : globalThis.pmRows.get(params[0]);
    const call = {
      name,
      seq: ++sequence,
      parent: parent?.seq ?? null,
      caller,
      empty: rows ? rows.length === 0 : parent?.empty,
      arity: rows
        ? Math.max(0, ...rows.map((r) => r.terms.length))
        : parent?.arity,
      flow: parent?.flow ?? "not tried",
      selection: frames.find(
        (f) =>
          f.scriptName.endsWith("/relation-selection.js") &&
          ["restore", "rollback", "selectRelations"].includes(f.functionName),
      )?.functionName,
    };
    stack.push(call);
    const start = performance.now();
    let output;
    try {
      output = run(...params);
      return output;
    } finally {
      call.ms = performance.now() - start;
      stack.pop();
      call.status = output?.status ?? (output ? "proof" : "null");
      if (name === "placeByFlow") {
        call.status = call.flow = output ? "point" : "null";
        parent.flow = call.flow;
      }
      if (name === "solveLp") {
        call.reason =
          call.arity >= 3
            ? "rows"
            : call.flow !== "null"
              ? "other"
              : output?.status === "infeasible"
                ? "infeasible"
                : output?.status === "optimal"
                  ? "uncertified"
                  : "other";
        call.exact = output?.status === "optimal" ? "feasible" : output?.status;
      } else if (name !== "placeByFlow" && call.flow !== "point") {
        call.exact =
          {
            feasible: "feasible",
            contradictory: "infeasible",
            proof: "infeasible",
          }[call.status] ?? "unresolved";
      }
      appendFileSync(path, JSON.stringify(call) + "\n");
    }
  };
}

// Fail loudly if the compiled call sites change.
function edit(phase, module, from, to) {
  const path = join(args.dist, phase, "layout", module + ".js");
  const source = readFileSync(path, "utf8");
  if (source.split(from).length !== 2)
    throw new Error("Check patch site in " + path);
  writeFileSync(
    path,
    source.replace(from, () => to),
  );
}

function instrument() {
  // Source checks bypass placeModel. Track the original rows before
  // mixedInput adds a second representation of the graph equalities.
  const site = "const graph = normalizeRelations(system);";
  edit(
    "trace",
    "math/mixed-input",
    site,
    site + " globalThis.pmRows.set(graph, rows);",
  );
  for (const [module, name] of [
    ["relations/axis-point", "placeModel"],
    ["math/flow-place", "placeByFlow"],
    ["math/state-place", "placeInState"],
    ["math/state-place", "explainInState"],
    ["math/exact-simplex", "solveLp"],
  ]) {
    edit(
      "trace",
      module,
      `export function ${name}(`,
      `export function ${name}(...args) {
      return globalThis.pmTrace("${name}", raw_${name}, args);
    }
    function raw_${name}(`,
    );
  }
}

function prototype() {
  // Only the null-flow branch passes this flag. Preserve early conflicts
  // from equality insertion, all source-only checks and general-mode rows.
  edit(
    "after",
    "relations/axis-point",
    "maxNodes ?? 2_000);",
    "maxNodes ?? 2_000, model.rows.length === 0);",
  );
  edit(
    "after",
    "math/state-place",
    "steady, maxNodes) {",
    "steady, maxNodes, missedFlow = false) {",
  );
  const site =
    'const solution = inserted.kind === "accepted" ? solve(inserted.state, targets) : inserted;';
  edit(
    "after",
    "math/state-place",
    site,
    `
    if (missedFlow && inserted.kind === "accepted" && differenceContradicts(inserted.state.rows) === true) {
      const proof = cycleProof(graph, rows);
      if (proof) {
        globalThis.cycleAnswers = (globalThis.cycleAnswers ?? 0) + 1;
        return { status: "contradictory", proof };
      }
    }
    ${site}`,
  );
  appendFileSync(
    join(args.dist, "after/layout/math/state-place.js"),
    `
import { differenceContradicts } from "./difference-check.js";
import { longestPaths, positiveCycle } from "./paths.js";

// In this branch both directions of every equality already occur as
// graph bounds. One unit on each edge of a simple positive cycle cancels
// all variables. Replay it on the original rows before returning it.
function cycleProof(graph, rows) {
  const {predecessors, changed} = longestPaths(graph, Array(graph.variables.length + 1).fill(0));
  if (changed === undefined) return;
  const support = new Set(positiveCycle(predecessors, changed));
  const proof = {
    bounds: graph.edges.map(e => support.has(e) ? ratio(1n) : zero),
    equalities: rows.map(() => zero)
  };
  if (checkMixedContradiction(graph, rows, proof)) return proof;
}
`,
  );
}

function prepare() {
  // Require a new directory. Never patch the build, or reuse a stale copy.
  const dir = resolve(args.dist);
  const parent = realpathSync(dirname(dir));
  if ((parent + sep).startsWith(realpathSync(".") + sep))
    throw new Error("Use a fresh directory outside the repository");
  mkdirSync(dir);
  symlinkSync(resolve("node_modules"), join(dir, "node_modules"), "dir");
  writeFileSync(join(dir, "package.json"), '{"type":"module"}');
  for (const phase of ["trace", "after"])
    cpSync("dist", join(dir, phase), { recursive: true });
  instrument();
  prototype();
}

await main();
