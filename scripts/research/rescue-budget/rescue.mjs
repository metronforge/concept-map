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
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const cache = ".cache/rescue-budget";
const file = join(cache, "layouts.jsonl");

// Copied verbatim from scripts/research/placement-modes/modes.mjs.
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

function* cases() {
  const examples = globSync("examples/**/map.json", {
    exclude: ["**/node_modules/**"],
  }).sort();
  const product = [
    ...examples.map((path) => ({
      id: path.slice("examples/".length, -"/map.json".length),
      map: json(path),
    })),
    ...json("test/fixtures/book-maps.json"),
  ];
  const { format, direction } = json("examples/relations/map.json");
  for (const engine of ["dagre", "elk"]) {
    for (const { id, map } of product)
      for (const width of ["natural", 39])
        yield { set: "product", engine, id, width, map };
    for (let seed = 1; seed <= 40; seed++)
      yield {
        set: "random",
        engine,
        id: String(seed),
        width: "natural",
        map: { ...synth(100, 3, seed, direction), format },
      };
  }
}

// Observe the existing search in the copy. Start counting after its budget
// guard, so skipped sides and the check for a seventeenth try never count.
function instrument(dir) {
  const path = join(dir, "layout/route-sides.js");
  let source = readFileSync(path, "utf8");
  assert.match(source, /const BUDGET = 16;/);
  function patch(before, after) {
    assert.equal(source.split(before).length, 2, "Check patch site: " + before);
    source = source.replace(before, () => after);
  }
  patch(
    "export function routeSides(",
    `export function routeSides(...args) {
    return globalThis.traceSides(search, args);
  }
  function search(attempts, `,
  );
  patch(
    "const tried = new Map(chosen)",
    `const attempt = { index: BUDGET - budget, placed: false, routed: false };
    attempts.push(attempt);
    const tried = new Map(chosen)`,
  );
  patch(
    'if (placed.status !== "placed")',
    `attempt.placed = placed.status === "placed";
    if (!attempt.placed) attempt.elapsed = globalThis.elapsed();
    if (placed.status !== "placed")`,
  );
  patch(
    "const routed = route(boxes);",
    `const routed = route(boxes);
    attempt.routed = !routed.conflicts.length;
    attempt.elapsed = globalThis.elapsed();`,
  );
  writeFileSync(path, source);
}

async function measure(dir) {
  const { map, engine, width } = json(0);
  const load = (name) =>
    import(pathToFileURL(join(dir, "layout", name + ".js")));
  const { layout } = await load("index");
  const adapter = (await load(engine))[engine + "Engine"];
  const options = width === "natural" ? {} : { widthEm: width };
  const calls = [];
  globalThis.elapsed = () => (performance.now() - start) / 1000;
  globalThis.traceSides = (search, args) => {
    const attempts = [];
    const call = { attempts };
    calls.push(call);
    try {
      return search(attempts, ...args);
    } finally {
      call.returnedAt = globalThis.elapsed();
      const last = attempts.at(-1);
      if (last) last.elapsed ??= call.returnedAt;
      call.outcome = last?.routed
        ? last.index
        : last
          ? "exhausted"
          : "no pairs";
    }
  };
  let result;
  const start = performance.now();
  try {
    await layout(map, adapter, options);
    result = { status: "ok" };
  } catch (error) {
    result = { status: "refused", error: error.name, message: error.message };
  }
  const seconds = globalThis.elapsed();
  for (const call of calls) call.after = seconds - call.returnedAt;
  process.stdout.write(JSON.stringify({ ...result, seconds, calls }));
}

function run(dir, item) {
  const worker = spawnSync(process.execPath, [import.meta.filename, dir], {
    input: JSON.stringify(item),
    encoding: "utf8",
    timeout: 120_000,
    killSignal: "SIGKILL",
    stdio: ["pipe", "pipe", "inherit"],
  });
  if (worker.error?.code === "ETIMEDOUT")
    return { status: "timeout", seconds: 120 };
  if (worker.error) throw worker.error;
  assert.equal(worker.status, 0, "Worker failed for " + item.id);
  return JSON.parse(worker.stdout);
}

function main() {
  const key = ({ set, engine, id, width }) =>
    [set, engine, id, width].join("/");
  mkdirSync(cache, { recursive: true });
  const saved = new Set(
    existsSync(file)
      ? readFileSync(file, "utf8")
          .split("\n")
          .filter(Boolean)
          .map((line) => key(JSON.parse(line)))
      : [],
  );
  const temp = realpathSync(tmpdir());
  assert.ok(
    !(temp + sep).startsWith(realpathSync(".") + sep),
    "Use a temporary directory outside the repository",
  );
  const scratch = mkdtempSync(join(temp, "rescue-budget-"));
  try {
    const copy = join(scratch, "dist");
    cpSync("dist", copy, { recursive: true });
    symlinkSync(resolve("node_modules"), join(scratch, "node_modules"), "dir");
    writeFileSync(join(scratch, "package.json"), '{"type":"module"}');
    instrument(copy);
    for (const item of cases()) {
      if (saved.has(key(item))) continue;
      const { set, engine, id, width } = item;
      const result = run(copy, item);
      appendFileSync(
        file,
        JSON.stringify({ set, engine, id, width, ...result }) + "\n",
      );
      console.log(
        key(item),
        result.status,
        result.seconds.toFixed(3),
        result.calls?.map((c) => c.outcome),
      );
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

if (process.argv[2]) await measure(process.argv[2]);
else main();
