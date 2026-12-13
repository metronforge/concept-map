import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { format } from "prettier";

const rows = readFileSync(".cache/narrow-convergence/cases.jsonl", "utf8")
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));
const engines = ["dagre", "elk"];
const widths = [30, 39, 50, 60];
const converged = (r) => r.status === "converged";
const negative = (r) => r.status === "diverged" || r.status === "oscillating";
const narrow = rows.filter((r) => converged(r) || negative(r));
const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const ids = new Set(rows.map((r) => r.id));
assert.equal(ids.size, 34, "Run converge.mjs to complete the corpus");
assert.equal(rows.length, ids.size * engines.length * widths.length);
const groups = engines.flatMap((engine) =>
  widths.map((width) => {
    const group = rows.filter((r) => r.engine === engine && r.width === width);
    assert.equal(new Set(group.map((r) => r.id)).size, ids.size);
    return { engine, width, group };
  }),
);

function pair(values, decimals = 1) {
  if (!values.length) return "—";
  const sorted = values.toSorted((a, b) => a - b);
  const mid = sorted.length / 2;
  const median = (sorted[Math.floor(mid)] + sorted[Math.ceil(mid) - 1]) / 2;
  const show = (n) => Number(n.toFixed(decimals));
  return show(median) + " / " + show(sorted.at(-1));
}

function q1() {
  const statuses = [
    "fits",
    "converged",
    "diverged",
    "oscillating",
    "timeout",
    "refused",
  ];
  return [
    [
      "Engine",
      "em",
      ...statuses,
      "Converged steps med/max",
      "Iteration ms med/max",
      "Today ms med/max",
    ],
    ...groups.map(({ engine, width, group }) => {
      const wins = group.filter(converged);
      return [
        engine,
        width,
        ...statuses.map((s) => group.filter((r) => r.status === s).length),
        pair(wins.map((r) => r.sequence.length - 1)),
        pair(wins.map((r) => r.iterationMs)),
        pair(wins.map((r) => r.today.ms)),
      ];
    }),
  ];
}

// Replay measured prefixes. The natural draw is charged once. Reusing
// it at 10.5 costs no draw, and the later fixed-size redraw is only for Q3.
function replay(row, k, t, c) {
  const { sequence: s, drawMs } = row;
  let ms = drawMs[0],
    index = 1;
  for (let i = 1; i <= k && i < s.length; i++) {
    if (s[i - 1] !== 10.5) ms += drawMs[index++];
    if (s[i] > c * s[0]) return { yes: false, ms };
    if (Math.abs(s[i] - s[i - 1]) / s[i - 1] < t / 100)
      return { yes: true, ms };
  }
  return { yes: false, ms };
}

function matrix(predictions) {
  let tp = 0,
    fp = 0,
    tn = 0,
    fn = 0;
  for (const [i, yes] of predictions.entries()) {
    if (converged(narrow[i])) {
      if (yes) tp++;
      else fn++;
    } else if (yes) fp++;
    else tn++;
  }
  return [tp, fp, tn, fn];
}

function test(k, t, c) {
  const result = narrow.map((r) => replay(r, k, t, c));
  const counts = matrix(result.map((r) => r.yes));
  const times = result.map((r) => r.ms);
  return { k, t, c, counts, times, total: sum(times) };
}

function q2() {
  const settings = [
    [2, 5],
    [5, 5],
    [10, 5],
    [2, 1.5],
    [2, 2],
    [5, 1.5],
  ];
  return [
    ["t / c", "k = 1", "k = 2", "k = 3", "k = 6", "Cap alone"],
    ...settings.map(([t, c]) => [
      t + "% / " + c,
      ...[1, 2, 3, 6].map((k) => test(k, t, c).counts.join("/")),
      c === 5
        ? "—"
        : matrix(
            narrow.map((r) => r.sequence.every((s) => s <= c * r.sequence[0])),
          ).join("/"),
    ]),
  ];
}

function q3() {
  const wins = rows.filter(converged);
  const pairs = wins.filter((r) => typeof r.identical === "boolean");
  const hard = (key) => sum(pairs.map((r) => r[key].hard));
  const affected = (key) => pairs.filter((r) => r[key].hard > 0).length;
  return [
    [
      "Converged",
      "Compared",
      "Identical JSON",
      "Hard defects today / fixed",
      "Drawings with defects today / fixed",
    ],
    [
      wins.length,
      pairs.length,
      pairs.filter((r) => r.identical).length,
      hard("today") + " / " + hard("point"),
      affected("today") + " / " + affected("point"),
    ],
  ];
}

function q4() {
  const failures = rows.filter(negative);
  const ratio = (r) => r.naturalWidth / (r.width * 10.5);
  return [
    [
      "Nonconverging",
      "Natural / (em × 10.5) med/max",
      ...widths.map((w) => w + " em med/max"),
    ],
    [
      failures.length,
      pair(failures.map(ratio), 2),
      ...widths.map((w) =>
        pair(failures.filter((r) => r.width === w).map(ratio), 2),
      ),
    ],
  ];
}

function candidate() {
  const options = [];
  for (const c of [1.5, 2, 5]) {
    for (const k of [1, 2, 3])
      for (const t of [2, 5, 10]) options.push(test(k, t, c));
    if (c < 5) options.push(test(6, 2, c));
  }
  // Require zero false positives, then minimise missed convergence,
  // then total measured draw time. Also show the best short test.
  const safe = options
    .filter((x) => x.counts[1] === 0)
    .sort((a, b) => a.counts[3] - b.counts[3] || a.total - b.total);
  const describe = (x) =>
    `k = ${x.k}, t = ${x.t}%, c = ${x.c} (${pair(x.times)} ms median / max, ${x.counts[1]} false positives, ${x.counts[3]} misses)`;
  const short = safe.find((x) => x.k <= 3);
  const alternative =
    short && short !== safe[0]
      ? `, versus ${describe(short)} for the best short test`
      : "";
  return `On ${narrow.length} cases, the fastest match by total draw time was ${describe(safe[0])}${alternative}.\n`;
}

const query = process.argv[2];
if (query === "candidate") process.stdout.write(candidate());
else {
  const build = new Map([
    ["q1", q1],
    ["q2", q2],
    ["q3", q3],
    ["q4", q4],
  ]).get(query);
  if (!build) throw new Error("Choose q1, q2, q3, q4 or candidate");
  const [header, ...data] = build();
  const markup = [header, header.map(() => "---"), ...data]
    .map((cells) => "| " + cells.join(" | ") + " |")
    .join("\n");
  process.stdout.write(await format(markup, { parser: "markdown" }));
}
