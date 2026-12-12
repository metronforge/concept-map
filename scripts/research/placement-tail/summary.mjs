import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { format } from "prettier";

const read = (name) => readFileSync(".cache/placement-tail/" + name, "utf8");
const records = (name) =>
  read(name + ".jsonl")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
const rows = records("time");
const finished = rows.filter((r) => r.status !== "timeout");
const call = (r, k) => r.calls[k] ?? { n: 0, ms: 0 };
const seconds = (ms) => (ms / 1000).toFixed(3);
const share = (n, d) => ((100 * n) / d).toFixed(1) + "%";

function check(row) {
  const { outer } = row;
  assert.ok(
    Object.values(outer).every((x) => x >= 0),
    row.key,
  );
  assert.ok(
    Math.abs(
      Object.values(outer).reduce((s, x) => s + x, 0) - row.seconds * 1000,
    ) < 1e-6,
  );
  const n = (k) => call(row, k).n;
  assert.equal(n("engine"), 1, row.key);
  assert.equal(n("flow") + n("cycle") + n("exact"), n("placeModel"), row.key);
  assert.equal(n("exact") + n("direct"), n("placeInState"), row.key);
  assert.equal(n("trial") + n("restore") + n("sideRetry"), n("solve"), row.key);
  assert.ok(n("dropped") <= n("rollback"), row.key);
}

const groups = [];
for (const set of ["facts", "random"])
  for (const engine of ["dagre", "elk"]) {
    const data = rows.filter((r) => r.set === set && r.engine === engine);
    const ids = new Set(data.map((r) => r.id));
    assert.equal(ids.size, set === "facts" ? 23 : 10);
    assert.equal(ids.size, data.length);
    const done = data.filter((r) => r.status !== "timeout");
    done.forEach(check);
    groups.push({ set, engine, done, timeouts: data.length - done.length });
  }

function pair(data, fn, display = String) {
  if (!data.length) return "—";
  const values = data.map(fn).sort((a, b) => a - b);
  const mid = values.length / 2;
  const median = (values[Math.floor(mid)] + values[Math.ceil(mid) - 1]) / 2;
  return display(median) + " / " + display(values.at(-1));
}

function q1() {
  const phases = [
    "engine",
    "placeRelations",
    "placeSketch",
    "routeChannelLayout",
    "placeAnnotations",
    "other",
  ];
  return [
    [
      "Set",
      "Engine",
      "OK / refused / timeout",
      "Total",
      "Adapter",
      "Relations",
      "Sketch",
      "Routing",
      "Annotations",
      "Other",
    ],
    ...groups.map(({ set, engine, done, timeouts }) => {
      const ok = done.filter((r) => r.status === "ok").length;
      return [
        set,
        engine,
        [ok, done.length - ok, timeouts].join(" / "),
        pair(done, (r) => r.seconds * 1000, seconds),
        ...phases.map((k) => pair(done, (r) => r.outer[k], seconds)),
      ];
    }),
  ];
}

function q2() {
  const metrics = {
    placeModel: "placeModel",
    "Flow point": "flow",
    "Cycle proof": "cycle",
    "Exact via placeModel": "exact",
    "Direct placeInState": "direct",
    solveLp: "solveLp",
    selectRelations: "selectRelations",
    "All solve calls": "solve",
    "Preferred trials": "trial",
    "Initial and restored prefixes": "restore",
    "Side retries": "sideRetry",
    "Rollback calls": "rollback",
    "Actual drops": "dropped",
  };
  return [
    ["Calls · seconds", ...groups.map((g) => g.set + " " + g.engine)],
    ...Object.entries(metrics).map(([label, key]) => [
      label,
      ...groups.map(({ done }) =>
        [
          pair(done, (r) => call(r, key).n),
          pair(done, (r) => call(r, key).ms, seconds),
        ].join(" · "),
      ),
    ]),
  ];
}

// One interval per sample on the monotonic clock, clipped to the public
// layout call. A function gets the interval once even in a recursive stack.
function profile(row) {
  const { nodes, startTime, endTime, samples, timeDeltas } = JSON.parse(
    read(row.key + ".cpuprofile"),
  );
  assert.ok(startTime <= row.startUs && row.endUs <= endTime);
  assert.equal(samples.length, timeDeltas.length);
  const parents = new Map();
  for (const n of nodes)
    for (const child of n.children ?? []) parents.set(child, n.id);
  const frames = new Map(nodes.map((n) => [n.id, n.callFrame]));
  const weights = new Map();
  const totals = {
    gc: 0,
    selection: 0,
    exact: 0,
    routing: 0,
    arithmetic: 0,
    channel: 0,
    annotations: 0,
    shortest: 0,
    solves: 0,
  };
  let clock = startTime,
    last = row.startUs;
  for (const [i, sample] of samples.entries()) {
    clock += timeDeltas[i];
    // V8 timestamps occasionally step back a few microseconds. Never charge the same interval twice.
    const end = Math.min(clock, row.endUs);
    if (end <= last) continue;
    const dt = end - last;
    last = end;
    const functions = new Set(),
      groups = new Set();
    for (let id = sample; id !== undefined; id = parents.get(id)) {
      const {
        url,
        functionName: name,
        lineNumber,
        columnNumber,
      } = frames.get(id);
      if (name === "(garbage collector)") groups.add("gc").add("arithmetic");
      if (!url) continue;
      const module = url.split("/").at(-1);
      functions.add([url, lineNumber + 1, columnNumber + 1, name].join("\t"));
      if (
        module === "relation-selection.js" &&
        ["selectRelations", "rollback"].includes(name)
      )
        groups.add("selection");
      if (["placeInState", "explainInState", "solveLp"].includes(name))
        groups.add("exact");
      if (name === "shortestChannel") groups.add("shortest");
      if (module === "relation-selection.js" && name === "solve")
        groups.add("solves");
      if (name === "routeChannelLayout") groups.add("routing").add("channel");
      if (name === "placeAnnotations") groups.add("routing").add("annotations");
      if (["rational.js", "rational-operations.js"].includes(module))
        groups.add("arithmetic");
    }
    for (const key of functions) weights.set(key, (weights.get(key) ?? 0) + dt);
    for (const k of groups) totals[k] += dt;
  }
  const duration = last - row.startUs;
  assert.ok(duration > 0);
  return { duration, weights, totals };
}

function rank({ weights, duration }) {
  return [...weights]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([key, time]) => {
      const [url, line, , name] = key.split("\t");
      const label =
        !name || name === "solve"
          ? url.split("/").at(-1) + ":" + line + (name ? " " + name : "")
          : name;
      return label + " " + share(time, duration);
    });
}

function q3() {
  const profiles = records("profile");
  const cases = finished.toSorted((a, b) => b.seconds - a.seconds).slice(0, 5);
  assert.equal(profiles.length, cases.length);
  const data = cases.map((row) => {
    const p = profiles.find((p) => p.key === row.key);
    if (p.status === "timeout") return null;
    assert.deepEqual([p.status, p.message], [row.status, row.message]);
    return profile(p);
  });
  const complete = data.filter(Boolean);
  const duration = complete.reduce((s, p) => s + p.duration, 0);
  const weights = new Map();
  for (const p of complete)
    for (const [key, dt] of p.weights)
      weights.set(key, (weights.get(key) ?? 0) + dt);
  const ranked = [...data, { duration, weights }].map((p) => p && rank(p));
  const metric = (label, key) => {
    const pooled = complete.reduce((s, p) => s + p.totals[key], 0);
    return [
      label,
      ...data.map((p) => (p ? share(p.totals[key], p.duration) : "—")),
      duration ? share(pooled, duration) : "—",
    ];
  };
  return [
    [
      "Rank / share",
      ...cases.map((r) => r.key + " (" + r.seconds.toFixed(3) + " s)"),
      "Pooled",
    ],
    ...Array.from({ length: 10 }, (_, i) => [
      i + 1,
      ...ranked.map((r) => (r ? r[i] : "timeout")),
    ]),
    metric("GC", "gc"),
    metric("Selection or rollback", "selection"),
    metric("All selection and retry solves", "solves"),
    metric("Exact state or LP", "exact"),
    metric("Channel or annotations", "routing"),
    metric("routeChannelLayout", "channel"),
    metric("shortestChannel", "shortest"),
    metric("Annotations", "annotations"),
    metric("Rational helpers or GC", "arithmetic"),
  ];
}

const query = new Map([
  ["q1", q1],
  ["q2", q2],
  ["q3", q3],
]).get(process.argv[2]);
if (!query) throw new Error("Choose q1, q2 or q3");
const [header, ...body] = query();
const markdown = [header, header.map(() => "---"), ...body]
  .map((cells) => "| " + cells.join(" | ") + " |")
  .join("\n");
process.stdout.write(await format(markdown, { parser: "markdown" }));
