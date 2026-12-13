import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { format } from "prettier";

const rows = readFileSync(".cache/narrow-shapes/cases.jsonl", "utf8")
  .trim()
  .split("\n")
  .map(JSON.parse);
const engines = ["dagre", "elk"];
const widths = [30, 39, 50, 60];
const variants = ["base", "P", "D", "W", "PW"];
const key = (r) => [r.engine, r.width, r.id].join("/");
const groups = Map.groupBy(rows, (r) => r.variant);
const base = new Map(groups.get("base").map((r) => [key(r), r]));
const reference = (r) => base.get(key(r));
const win = (r) => r.status === "fits" || r.status === "converged";
const miss = (r) => r.status === "diverged" || r.status === "oscillating";
const count = (cases, condition) => cases.filter(condition).length;
const misses = groups.get("base").filter(miss);

// The complete #413 input has 171 cases needing a resize, 15 with rightward
// flow and 84 using ELK. Do not interpret a partial run as a negative result.
assert.equal(base.size, 171);
for (const [i, v] of variants.entries()) {
  const cases = groups.get(v);
  assert.equal(
    cases.length,
    [171, 171, 15, 84, 84][i],
    "Incomplete variant " + v,
  );
  assert.equal(new Set(cases.map(key)).size, cases.length);
  for (const r of cases) {
    assert.ok(reference(r));
    assert.ok(win(r) || miss(r) || ["refused", "timeout"].includes(r.status));
    if (v.includes("W")) assert.equal(r.engine, "elk");
  }
}

function pair(values, digits = 1) {
  if (!values.length) return "—";
  const ordered = values.toSorted((a, b) => a - b);
  const half = ordered.length / 2;
  const median = (ordered[Math.ceil(half) - 1] + ordered[Math.floor(half)]) / 2;
  return [median, ordered.at(-1)]
    .map((x) => Number(x.toFixed(digits)))
    .join(" / ");
}

function tally(group) {
  if (!group.length) return "—";
  const n = (s) => count(group, (r) => r.status === s);
  return [
    group.length,
    n("fits"),
    n("converged"),
    count(group, miss),
    n("timeout"),
    n("refused"),
  ].join("/");
}

function convergence() {
  return [
    [
      "Engine",
      "em",
      "base",
      "P (no arrow labels)",
      "D (down)",
      "W (MIN_WIDTH)",
      "PW (P + W)",
    ],
    ...engines.flatMap((engine) =>
      widths.map((width) => [
        engine,
        width,
        ...variants.map((v) =>
          tally(
            groups
              .get(v)
              .filter((r) => r.engine === engine && r.width === width),
          ),
        ),
      ]),
    ),
  ];
}

function comparison(cases) {
  const results = cases.filter(win);
  const saved = results.filter((r) => miss(reference(r)));
  const paired = results.filter(
    (r) => r.status === "converged" && reference(r).status === "converged",
  );
  const checked = (r) =>
    Number.isFinite(r.hard) && Number.isFinite(reference(r).hard);
  const increased = (r) => r.hard > reference(r).hard;
  const hard = (items) => items.reduce((total, r) => total + r.hard, 0);
  return {
    tested: count(cases, (r) => miss(reference(r))),
    saved,
    lost: count(cases, (r) => win(reference(r)) && !win(r)),
    paired: paired.length,
    defects: paired.every(checked)
      ? hard(paired.map(reference)) + " → " + hard(paired)
      : "—",
    worse: results.filter((r) => r.status === "converged" && increased(r)),
    worseFits: results.filter((r) => r.status === "fits" && increased(r)),
    affected: count(saved, (r) => r.hard > 0),
    complete: results.every(checked),
  };
}

function rescued() {
  const table = [
    [
      "Engine",
      "Variant",
      "Rescued / tried",
      "Pages med/max",
      "Lost",
      "Rescues with defects",
      "Both converged",
      "Hard base → variant",
      "Worse converged / fits",
    ],
  ];
  for (const engine of engines) {
    for (const v of variants.slice(1)) {
      const group = groups.get(v).filter((r) => r.engine === engine);
      if (!group.length) continue;
      const c = comparison(group);
      table.push([
        engine,
        v,
        c.saved.length + " / " + c.tested,
        pair(
          c.saved.map((r) => r.pages),
          2,
        ),
        c.lost,
        c.complete ? c.affected : "—",
        c.paired,
        c.paired ? c.defects : "—",
        c.complete ? c.worse.length + " / " + c.worseFits.length : "—",
      ]);
    }
  }
  return table;
}

function diagnosis() {
  return [
    [
      "Engine",
      "Base misses",
      "Nodes",
      "Rank width %",
      "Lanes",
      "Lane span %",
      "Widest label %",
    ],
    ...engines.map((engine) => {
      const data = misses
        .filter((r) => r.engine === engine)
        .map((r) => r.diagnosis);
      const stat = (field, factor = 1) =>
        pair(data.map((d) => d[field] * factor));
      return [
        engine,
        data.length,
        stat("nodes"),
        stat("rankShare", 100),
        stat("lanes"),
        stat("laneShare", 100),
        stat("labelShare", 100),
      ];
    }),
  ];
}

function cost() {
  return [
    ["Variant", "Timed cases", "Test ms med/max"],
    ...variants.map((v) => {
      const times = groups
        .get(v)
        .filter((r) => r.status !== "timeout")
        .map((r) => r.ms);
      return [v, times.length, pair(times)];
    }),
  ];
}

function candidate() {
  const ranked = variants
    .slice(1)
    .map((v) => ({ v, ...comparison(groups.get(v)) }))
    .sort((a, b) => b.saved.length - a.saved.length);
  const enough = (c) => c.saved.length >= 0.2 * misses.length;
  const eligible = ranked.filter(
    (c) => enough(c) && c.complete && !c.worse.length,
  );
  const best = eligible[0] ?? ranked[0];
  const n = best.saved.length,
    all = misses.length;
  const result = `${best.v} rescued ${n}/${all} base misses (${((100 * n) / all).toFixed(1)}%)`;
  if (!eligible.length)
    return `no shape step — ${result}, but none met both requirements.`;
  // Keep the issue's "converged" category distinct from a natural fit.
  const [r] = best.worseFits;
  const caveat = r
    ? `, but an immediate fit (${r.id}, ${r.engine}, ${r.width} em) went from ${reference(r).hard} to ${r.hard} hard defects`
    : "";
  return `${result} with no increase in hard defects on converged drawings${caveat}.`;
}

const query = process.argv[2];
if (query === "candidate") console.log(candidate());
else {
  const build = new Map([
    ["convergence", convergence],
    ["rescued", rescued],
    ["diagnosis", diagnosis],
    ["cost", cost],
  ]).get(query);
  if (!build)
    throw new Error(
      "Choose convergence, rescued, diagnosis, cost or candidate",
    );
  const [header, ...data] = build();
  const markdown = [header, header.map(() => "---"), ...data]
    .map((cells) => "| " + cells.join(" | ") + " |")
    .join("\n");
  process.stdout.write(await format(markdown, { parser: "markdown" }));
}
