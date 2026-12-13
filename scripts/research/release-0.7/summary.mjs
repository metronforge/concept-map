import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { format } from "prettier";

const rows = readFileSync(".cache/release-0.7/cases.jsonl", "utf8")
  .trim()
  .split("\n")
  .map(JSON.parse);
const builds = ["0.6.12", "main"];
const key = (r) => [r.path, r.id, r.engine, r.width].join("/");
const pairs = Map.groupBy(rows, key);
assert.equal(pairs.size, 228, "Incomplete comparison");
for (const pair of pairs.values()) {
  pair.sort((a, b) => builds.indexOf(a.build) - builds.indexOf(b.build));
  assert.deepEqual(
    pair.map((r) => r.build),
    builds,
  );
}

const groups = [];
for (const path of ["book", "sketch", "example"]) {
  for (const engine of ["dagre", "elk"]) {
    for (const width of ["natural", 39]) {
      const group = rows.filter(
        (r) => r.path === path && r.engine === engine && r.width === width,
      );
      const sets = builds.map((build) =>
        group.filter((r) => r.build === build),
      );
      for (const set of sets)
        assert.equal(set.length, path === "example" ? 11 : 23);
      groups.push({ path, engine, width, sets });
    }
  }
}

const sum = (items, get) => items.reduce((s, r) => s + get(r), 0);
const ok = (r) => r.status === "ok";
const percent = (n) => (n * 100).toFixed(2) + "%";
function share(items, kind) {
  const pairs = sum(items, (r) => r[kind].pairs);
  return pairs ? percent(sum(items, (r) => r[kind].matching) / pairs) : "—";
}

function quality(items) {
  const drawn = items.filter(ok);
  const n = (status) => items.filter((r) => r.status === status).length;
  return {
    counts: [drawn.length, n("refused"), n("timeout")].join("/"),
    hard: sum(drawn, (r) => r.hard),
    crossings: sum(drawn, (r) => r.crossings),
    bends: sum(drawn, (r) => r.bends),
    shares:
      items[0].path === "sketch"
        ? ["rank", "withinRank"].map((k) => share(drawn, k)).join(" / ")
        : "—",
  };
}

function totals() {
  return [
    [
      "Path",
      "Engine",
      "Width",
      "OK / refused / timeout",
      "Hard",
      "Crossings",
      "Bends",
      "Rank / within rank",
    ],
    ...groups.map(({ path, engine, width, sets }) => {
      const [a, b] = sets.map(quality);
      return [
        path,
        engine,
        width,
        ...Object.keys(a).map((k) => a[k] + " → " + b[k]),
      ];
    }),
  ];
}

function changes(a, b) {
  if (b.status === "refused" && a.status !== "refused")
    return ["New refusal (" + b.errorClass + ")"];
  if (!ok(a) || !ok(b)) return [];
  const diff = [];
  if (b.hard > a.hard) diff.push("Hard " + a.hard + " → " + b.hard);
  if (a.path === "sketch") {
    for (const k of ["rank", "withinRank"]) {
      const prev = a[k].share,
        now = b[k].share;
      if (prev !== null && now !== null && now < prev)
        diff.push(
          (k === "rank" ? "Rank" : "Within rank") +
            " " +
            percent(prev) +
            " → " +
            percent(now),
        );
    }
  }
  return diff;
}

function losses() {
  const result = [["Map", "Path", "Engine", "Width", "0.6.12 → main"]];
  for (const [a, b] of pairs.values()) {
    const diff = changes(a, b);
    if (diff.length)
      result.push([a.id, a.path, a.engine, a.width, diff.join(", ")]);
  }
  if (result.length === 1) result.push(["—", "—", "—", "—", "None"]);
  return result;
}

function times(items) {
  const sorted = items
    .filter((r) => r.status !== "timeout")
    .map((r) => r.ms)
    .sort((a, b) => a - b);
  const m = sorted.length / 2;
  const median = (sorted[Math.ceil(m) - 1] + sorted[Math.floor(m)]) / 2;
  return { median, max: sorted.at(-1) };
}

function time() {
  const show = ({ median, max }) => median.toFixed(1) + " / " + max.toFixed(1);
  return [
    ["Path", "Engine", "Width", "0.6.12 ms med/max", "main ms med/max"],
    ...groups.map(({ path, engine, width, sets }) => [
      path,
      engine,
      width,
      ...sets.map((set) => show(times(set))),
    ]),
  ];
}

function verdict() {
  const [a, b] = builds.map((build) => rows.filter((r) => r.build === build));
  const total = (items, k) => sum(items.filter(ok), (r) => r[k]);
  const hard = (items) => total(items, "hard");
  const lines = (items) => total(items, "crossings") + total(items, "bends");
  const refused = (items) => items.filter((r) => r.status === "refused").length;
  const added = [...pairs.values()].filter(
    ([prev, next]) => prev.status !== "refused" && next.status === "refused",
  ).length;
  const slower = groups.filter(
    ({ sets: [prev, next] }) => times(next).median > times(prev).median,
  );
  const problems = [];
  if (hard(b) > hard(a))
    problems.push(`hard defects rose from ${hard(a)} to ${hard(b)}`);
  if (added)
    problems.push(
      `${added} new refusal(s) (${refused(a)} → ${refused(b)} total)`,
    );
  if (lines(b) > lines(a))
    problems.push(`crossings plus bends rose from ${lines(a)} to ${lines(b)}`);
  if (slower.length)
    problems.push(
      `median time rose in ${slower.length} of ${groups.length} groups`,
    );
  if (!problems.length) return "**met**";
  const decision =
    hard(b) > hard(a) || refused(b) > refused(a) ? "not met" : "mixed";
  return (
    "**" + decision + "** — " + new Intl.ListFormat("en").format(problems) + "."
  );
}

const query = process.argv[2];
if (query === "verdict") console.log(verdict());
else {
  const table = new Map([
    ["totals", totals],
    ["losses", losses],
    ["time", time],
  ]).get(query);
  if (!table) throw new Error("Choose totals, losses, time or verdict");
  const [head, ...data] = table();
  const markdown = [head, head.map(() => "---"), ...data]
    .map((cells) => "| " + cells.join(" | ") + " |")
    .join("\n");
  process.stdout.write(await format(markdown, { parser: "markdown" }));
}
