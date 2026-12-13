import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { format } from "prettier";

const rows = readFileSync(".cache/rescue-budget/layouts.jsonl", "utf8")
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));
const budgets = [1, 2, 4, 8, 16];
const successful = (call) => Number.isInteger(call.outcome);

function validate(row) {
  if (row.status === "timeout") {
    assert.equal(row.seconds, 120);
    return;
  }
  assert.ok(["ok", "refused"].includes(row.status));
  let previous = 0;
  for (const { attempts, returnedAt, after, outcome } of row.calls) {
    assert.ok(attempts.length <= 16);
    for (const [i, attempt] of attempts.entries()) {
      assert.equal(attempt.index, i + 1);
      assert.equal(typeof attempt.placed, "boolean");
      assert.equal(attempt.routed, outcome === i + 1);
      if (attempt.routed) assert.ok(attempt.placed);
      assert.ok(previous <= attempt.elapsed && attempt.elapsed <= returnedAt);
      previous = attempt.elapsed;
    }
    const last = attempts.at(-1);
    assert.equal(
      outcome,
      last?.routed ? attempts.length : last ? "exhausted" : "no pairs",
    );
    assert.ok(returnedAt >= previous && after >= 0);
    assert.ok(Math.abs(returnedAt + after - row.seconds) < 1e-9);
    previous = returnedAt;
  }
}

const groups = [];
for (const set of ["product", "random"]) {
  for (const engine of ["dagre", "elk"]) {
    const layouts = rows.filter((r) => r.set === set && r.engine === engine);
    const keys = new Set(layouts.map((r) => r.id + "/" + r.width));
    assert.equal(keys.size, layouts.length);
    assert.equal(
      keys.size,
      set === "product" ? 68 : 40,
      "Run rescue.mjs to finish the sample",
    );
    layouts.forEach(validate);
    const done = layouts.filter((r) => r.status !== "timeout");
    groups.push({
      set,
      engine,
      layouts,
      done,
      calls: done.flatMap((r) => r.calls),
    });
  }
}

function calls() {
  return [
    [
      "Set",
      "Engine",
      "Layouts",
      "Timeouts",
      "Layouts calling routeSides",
      "Calls",
      "Success",
      "Exhausted",
      "No pairs",
    ],
    ...groups.map(({ set, engine, layouts, done, calls }) => [
      set,
      engine,
      layouts.length,
      layouts.length - done.length,
      done.filter((r) => r.calls.length).length,
      calls.length,
      calls.filter(successful).length,
      calls.filter((c) => c.outcome === "exhausted").length,
      calls.filter((c) => c.outcome === "no pairs").length,
    ]),
  ];
}

// Each attempt is timed from layout entry. For one call take the end of
// its retained prefix plus the observed work after return. With multiple
// calls, subtract only their omitted intervals to avoid adding tails twice.
function project(row, n) {
  let seconds = row.seconds,
    rescued = 0,
    refused = row.status === "refused";
  for (const call of row.calls) {
    const last = call.attempts[Math.min(n, call.attempts.length) - 1];
    if (last) seconds -= call.returnedAt - last.elapsed;
    if (successful(call)) {
      if (call.outcome <= n) rescued++;
      else refused = true;
    }
  }
  return { seconds, rescued, refused };
}

function budget() {
  const table = [
    [
      "N",
      "Set",
      "Engine",
      "Rescued calls",
      "Refused layouts",
      "Median s",
      "Max s",
    ],
  ];
  for (const n of budgets) {
    for (const { set, engine, done } of groups) {
      const values = done.map((row) => project(row, n));
      const times = values.map((v) => v.seconds).sort((a, b) => a - b);
      const mid = times.length / 2;
      const median = (times[Math.floor(mid)] + times[Math.ceil(mid) - 1]) / 2;
      table.push([
        n,
        set,
        engine,
        values.reduce((sum, v) => sum + v.rescued, 0),
        values.filter((v) => v.refused).length,
        times.length ? median.toFixed(4) : "—",
        times.at(-1)?.toFixed(4) ?? "—",
      ]);
    }
  }
  return table;
}

function product() {
  const table = [["Map", "Engine", "Width", "Success index"]];
  for (const row of rows.filter((r) => r.set === "product"))
    for (const c of row.calls ?? [])
      if (successful(c)) table.push([row.id, row.engine, row.width, c.outcome]);
  return table;
}

function candidate() {
  const wins = (set) =>
    groups
      .filter((g) => g.set === set)
      .flatMap((g) => g.calls.filter(successful));
  const product = wins("product"),
    random = wins("random");
  const kept = (n) => random.filter((c) => c.outcome <= n).length;
  // Test each integer, including the gaps between the five table rows.
  for (let n = 1; n <= 16; n++) {
    if (
      !product.every((c) => c.outcome <= n) ||
      100 * kept(n) < 95 * random.length
    )
      continue;
    const listed = budgets.find((b) => b >= n);
    const productResult = product.length
      ? `all ${product.length} product rescues`
      : "no product rescues to preserve";
    const lower =
      n === 1 ? "" : `, compared with ${kept(n - 1)} at N = ${n - 1}`;
    const rounded =
      listed === n
        ? ""
        : `, and ${listed} is the smallest listed budget that qualifies`;
    return `With ${productResult}, **N = ${n}** is the smallest candidate that retains at least 95% of random rescues (${kept(n)} of ${random.length}${lower})${rounded}.\n`;
  }
  throw new Error("Invalid success index");
}

const query = process.argv[2];
if (query === "candidate") process.stdout.write(candidate());
else {
  const build = new Map([
    ["calls", calls],
    ["budget", budget],
    ["product", product],
  ]).get(query);
  if (!build) throw new Error("Choose calls, budget, product or candidate");
  const [header, ...data] = build();
  const markdown = [header, header.map(() => "---"), ...data]
    .map((row) => "| " + row.join(" | ") + " |")
    .join("\n");
  process.stdout.write(await format(markdown, { parser: "markdown" }));
}
