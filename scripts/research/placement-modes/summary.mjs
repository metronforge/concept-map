import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { format } from "prettier";

const cache = ".cache/placement-modes";
const read = (path) => readFileSync(cache + "/" + path, "utf8");
const json = (path) => JSON.parse(read(path));
const sets = ["sketch", "facts", "random"];
const engines = ["dagre", "elk"];
const sum = (list) => list.reduce((a, b) => a + b, 0);
const seconds = (ms) => (ms / 1000).toFixed(3);
const percent = (n, d) => ((100 * n) / d).toFixed(2) + "%";
const total = (rows) => [rows.length, seconds(sum(rows.map((r) => r.ms)))];

function cases(set, engine) {
  const files = readdirSync(cache + "/before").filter(
    (name) =>
      name.startsWith(set + "-" + engine + "-") && name.endsWith(".json"),
  );
  assert.equal(
    files.length,
    set === "random" ? 10 : 23,
    "Incomplete before batch: " + set + " " + engine,
  );
  return files.map((name) => ({ name, before: json("before/" + name) }));
}

function traces(set, engine) {
  const all = [];
  const timeouts = [];
  for (const { name, before } of cases(set, engine)) {
    const row = json("trace/" + name);
    if (row.status === "timeout") timeouts.push(row.id);
    else if (before.status !== "timeout") {
      assert.equal(row.status, before.status, name);
      if (row.status === "ok") assert.equal(row.identical, true, name);
      else
        assert.deepEqual(
          [row.error, row.message],
          [before.error, before.message],
          name,
        );
    }
    const path = "trace/" + name + ".jsonl";
    if (!existsSync(cache + "/" + path)) assert.equal(row.status, "timeout");
    else
      for (const line of read(path).split("\n").filter(Boolean)) {
        const call = JSON.parse(line);
        assert.equal(typeof call.empty, "boolean", name);
        all.push(call);
      }
  }
  return { all, timeouts };
}

function q1(set, engine) {
  const { all, timeouts } = traces(set, engine);
  const models = all.filter((c) => c.name === "placeModel");
  const flow = models.filter((c) => c.flow === "point");
  const exact = models.filter((c) => c.flow !== "point");
  const direct = all.filter(
    (c) => c.parent === null && c.name !== "placeModel",
  );
  return [
    set,
    engine,
    ...total(models),
    models.filter((c) => !c.empty).length,
    ...total(flow),
    ...total(exact),
    ...total(direct),
    ...total(all.filter((c) => c.name === "solveLp")),
    timeouts.join(", ") || "—",
  ];
}

function q2(set, engine) {
  const lp = traces(set, engine).all.filter((c) => c.name === "solveLp");
  const reasons = ["rows", "infeasible", "uncertified", "other"];
  for (const c of lp) assert.ok(reasons.includes(c.reason));
  return reasons.map((reason) => {
    const group = lp.filter((c) => c.reason === reason);
    // Count the initiating branch once per LP. A reduced certificate may
    // itself need a second solve under the very same failed flow attempt.
    const replay = group.filter((c) =>
      c.caller.some((frame) =>
        frame.startsWith("math/placement-explanation.js"),
      ),
    );
    return [
      set,
      engine,
      reason,
      ...total(group),
      ...total(replay),
      group.filter((c) => c.exact === "infeasible").length,
    ];
  });
}

function q3(set) {
  const profile = engines
    .flatMap((e) => cases(set, e))
    .map((c) => c.before)
    .filter((c) => c.status !== "timeout")
    .sort((a, b) => b.ms - a.ms)[0];
  const name = `${set}-${profile.engine}-${profile.id}`;
  const run = json("profile/" + name + ".json");
  if (run.status === "timeout") return [set, name, ...Array(6).fill("timeout")];
  const { nodes, samples, timeDeltas } = json(set + ".cpuprofile");
  assert.equal(samples.length, timeDeltas.length);
  const frames = new Map(nodes.map((n) => [n.id, n]));
  const parents = new Map();
  for (const n of nodes)
    for (const child of n.children ?? []) parents.set(child, n.id);
  // Attribute each sampled interval once. Report both inclusive totals
  // and their intersection, with explicit V8 GC samples kept separate.
  const shares = { lp: 0, restore: 0, both: 0, gc: 0, other: 0, program: 0 };
  for (const [i, sample] of samples.entries()) {
    let lp = false,
      restore = false;
    const dt = timeDeltas[i];
    for (let id = sample; id !== undefined; id = parents.get(id)) {
      const { functionName: f, url } = frames.get(id).callFrame;
      if (f === "solveLp" && url.endsWith("/exact-simplex.js")) lp = true;
      if (
        (f === "rollback" || f === "restore") &&
        url.endsWith("/relation-selection.js")
      )
        restore = true;
    }
    const leaf = frames.get(sample).callFrame.functionName;
    if (leaf === "(garbage collector)") shares.gc += dt;
    else {
      if (lp) shares.lp += dt;
      if (restore) shares.restore += dt;
      if (lp && restore) shares.both += dt;
      if (!lp && !restore) shares.other += dt;
      if (leaf === "(program)") shares.program += dt;
    }
  }
  const duration = sum(timeDeltas);
  assert.equal(
    shares.lp + shares.restore - shares.both + shares.gc + shares.other,
    duration,
  );
  return [
    set,
    profile.engine + " " + profile.id,
    ...Object.values(shares).map((t) => percent(t, duration)),
  ];
}

function times(pairs, key) {
  const values = pairs
    .filter((p) => p[key].status !== "timeout")
    .map((p) => p[key].ms);
  if (!values.length) return ["—", "—"];
  const sorted = values.toSorted((a, b) => a - b);
  const mid = sorted.length / 2;
  return [
    seconds((sorted[Math.floor(mid)] + sorted[Math.ceil(mid) - 1]) / 2),
    seconds(sorted.at(-1)),
  ];
}

function compare(set, engine) {
  const pairs = cases(set, engine).map(({ name, before }) => ({
    before,
    after: json("after/" + name),
  }));
  const timed = pairs.filter(
    (p) => p.before.status !== "timeout" && p.after.status !== "timeout",
  );
  const old = timed.map((p) => p.before.ms);
  const next = timed.map((p) => p.after.ms);
  const changed = timed
    .filter((p) => p.after.identical === false)
    .map((p) => p.after.id);
  const unmatched = pairs
    .filter((p) => p.before.status !== p.after.status)
    .map(
      ({ before, after }) => `${before.id} ${before.status}→${after.status}`,
    );
  const counts = (key) =>
    ["ok", "refused", "timeout"]
      .map((status) => pairs.filter((p) => p[key].status === status).length)
      .join("/");
  return [
    set,
    engine,
    counts("before"),
    counts("after"),
    timed.length,
    ...times(pairs, "before"),
    ...times(pairs, "after"),
    seconds(sum(old)),
    seconds(sum(next)),
    timed.length ? percent(sum(old) - sum(next), sum(old)) : "—",
    sum(pairs.map((p) => p.after.cycles ?? 0)),
    timed.filter((p) => p.after.identical === true).length,
    changed.length + (changed.length ? " (" + changed.join(", ") + ")" : ""),
    unmatched.join(", ") || "—",
  ];
}

async function table(header, rows) {
  const lines = [header, header.map(() => "---"), ...rows].map(
    (row) => "| " + row.join(" | ") + " |",
  );
  process.stdout.write(await format(lines.join("\n"), { parser: "markdown" }));
}
const groups = sets.flatMap((s) => engines.map((e) => [s, e]));
switch (process.argv[2]) {
  case "q1":
    await table(
      [
        "Set",
        "Engine",
        "Solves",
        "Solve s",
        "With extra rows",
        "Flow",
        "Flow s",
        "Exact",
        "Exact s",
        "Direct",
        "Direct s",
        "LP",
        "LP s",
        "Timeout IDs",
      ],
      groups.map((g) => q1(...g)),
    );
    break;
  case "q2":
    await table(
      [
        "Set",
        "Engine",
        "Reason",
        "LP",
        "LP s",
        "Replays",
        "Replay s",
        "Infeasible LPs",
      ],
      groups.flatMap((g) => q2(...g)),
    );
    break;
  case "q3":
    await table(
      [
        "Set",
        "Slowest timed",
        "Simplex",
        "Rollback or restore",
        "Both",
        "GC",
        "Other",
        "Of which (program)",
      ],
      sets.map(q3),
    );
    break;
  case "q4":
    await table(
      [
        "Set",
        "Engine",
        "OK/R/T before",
        "OK/R/T after",
        "Timed pairs",
        "Median s",
        "Max s",
        "New median s",
        "New max s",
        "Paired sum s",
        "New paired sum s",
        "Saved",
        "Cycles",
        "Identical",
        "Changed (IDs)",
        "Status changes",
      ],
      groups.map((g) => compare(...g)),
    );
    break;
  default:
    throw new Error("Choose q1, q2, q3 or q4");
}
