import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { format } from "prettier";
import { bookMaps } from "../../comparison/maps.mjs";

const maps = bookMaps().map(({ id }) => id);
const facts = new Map();
const groups = [];
const losses = [];

function baseline(id, engine, width) {
  const folder = width === "natural" ? "raw" : "narrow";
  const path = `docs/evidence/sketches/solver/${engine}/${folder}/${id}.json`;
  const archive = JSON.parse(readFileSync(path, "utf8"));
  const score = archive[engine === "dagre" ? "preferredDagre" : "preferredElk"];
  // Every archived preferred case is a drawing. Required results are unrelated.
  assert.equal(archive.id, id);
  assert.ok(score.sketchOrder && score.pinDistance);
  return {
    ...score,
    ...score.sketchOrder,
    boxes: archive.boxes,
    distance: score.pinDistance.afterTranslation.mean,
  };
}

function compare(engine, width, variant) {
  const path = `.cache/sketch-facts/${engine}-${width}-${variant}.jsonl`;
  const rows = readFileSync(path, "utf8").trim().split("\n").map(JSON.parse);
  assert.deepEqual(rows.map((row) => row.id).sort(), maps.toSorted(), path);
  const ok = [];
  const base = [];
  const worse = [];
  let refused = 0;
  let timeout = 0;
  for (const row of rows.toSorted(
    (a, b) => maps.indexOf(a.id) - maps.indexOf(b.id),
  )) {
    const { id, status } = row;
    assert.deepEqual(
      [row.engine, row.width, row.variant],
      [engine, width, variant],
    );
    if (facts.has(id)) assert.deepEqual(row.facts, facts.get(id));
    facts.set(id, row.facts);
    const ref = baseline(id, engine, width);
    if (status === "refused") {
      refused++;
      continue;
    }
    if (status === "timeout") {
      timeout++;
      continue;
    }
    assert.equal(status, "ok");
    assert.equal(row.widths.pairs, row.facts.widths);
    assert.equal(row.heights.pairs, row.facts.heights);
    assert.equal(row.rank.pairs, ref.rank.pairs);
    assert.equal(row.withinRank.pairs, ref.withinRank.pairs);
    ok.push({ ...row, boxes: ref.boxes });
    base.push(ref);
    // Identical hand pairs give identical denominators. Empty sets cannot lose.
    if (
      row.rank.matching < ref.rank.matching ||
      row.withinRank.matching < ref.withinRank.matching ||
      row.hardDefects > ref.hardDefects
    ) {
      worse.push([
        id,
        engine,
        width,
        variant,
        points(row.rank, ref.rank),
        points(row.withinRank, ref.withinRank),
        signed(row.hardDefects - ref.hardDefects),
      ]);
    }
  }
  losses.push(...worse);
  return {
    engine,
    width,
    variant,
    ok,
    base,
    refused,
    timeout,
    losses: worse.length,
    pass: !worse.length && !refused,
  };
}

const sum = (rows, get) => rows.reduce((n, row) => n + get(row), 0);
const signed = (value, digits = 0) =>
  (value > 0 ? "+" : "") + value.toFixed(digits);
const points = (a, b) =>
  a.pairs ? signed((100 * (a.matching - b.matching)) / a.pairs, 2) : "—";

function median(rows) {
  const ms = rows.map((r) => r.layoutMs).sort((a, b) => a - b);
  return ms.length
    ? (
        (ms[Math.floor(ms.length / 2)] + ms[Math.floor((ms.length - 1) / 2)]) /
        2
      ).toFixed(1)
    : "—";
}

function pairs(rows, key) {
  return {
    matching: sum(rows, (r) => r[key].matching),
    pairs: sum(rows, (r) => r[key].pairs),
  };
}

function agreement(ok, key, base) {
  const a = pairs(ok, key);
  if (!a.pairs) return "—";
  const total = `${a.matching}/${a.pairs} (${((100 * a.matching) / a.pairs).toFixed(2)}%)`;
  if (!base) return total;
  const b = pairs(base, key);
  return `${total} ${signed(a.matching - b.matching)} / ${points(a, b)} pp`;
}

function results({
  engine,
  width,
  variant,
  ok,
  base,
  refused,
  timeout,
  losses,
}) {
  const delta = (get, digits = 0) =>
    ok.length
      ? `${get(ok).toFixed(digits)} (${signed(get(ok) - get(base), digits)})`
      : "—";
  const distance = (rows) =>
    sum(rows, (r) => r.distance * r.boxes) / sum(rows, (r) => r.boxes);
  return [
    engine,
    width,
    variant,
    ok.length,
    refused,
    timeout,
    ...["hardDefects", "crossings", "bends"].map((key) =>
      delta((rows) => sum(rows, (r) => r[key])),
    ),
    delta(distance, 2),
    agreement(ok, "rank", base),
    agreement(ok, "withinRank", base),
    agreement(ok, "widths"),
    agreement(ok, "heights"),
    median(ok),
    losses,
  ];
}

function factRows() {
  const labels = {
    ranks: "Ranks including singletons",
    sameRank: "Ranks with at least two nodes (sameRank)",
    within: "Adjacent pairs within ranks",
    edges: "Rank order along edges",
    sides:
      "Unexpressed neighbour sides (one per cross-rank edge with unequal cross-axis centres)",
    widths: "Hand widths differing by at least one unit (pairs)",
    heights: "Hand heights differing by at least one unit (pairs)",
  };
  return Object.entries(labels).map(([key, label]) => [
    label,
    sum([...facts.values()], (f) => f[key]),
  ]);
}

function decision() {
  const passing = groups.filter((g) => g.pass);
  const full = ["A", "B"].filter(
    (v) => passing.filter((g) => g.variant === v).length === 4,
  );
  if (full.length)
    return `**adopt** — ${full.join(" and ")} passed 4/4 engine and width combinations with zero losses and zero refusals.`;
  if (passing.length)
    return `**narrow** — ${passing.length}/8 combinations passed with zero losses and zero refusals (${passing.map((g) => `${g.variant} on ${g.engine === "dagre" ? "Dagre" : "ELK"} at ${g.width === "39" ? "39 em" : "natural width"}`).join(", ")}).`;
  return `**drop** — 0/8 combinations passed, with ${losses.length} losses and ${sum(groups, (g) => g.refused)} refusals against zero baseline refusals.`;
}

async function table(header, rows) {
  const lines = [header, header.map(() => "---"), ...rows].map(
    (row) => "| " + row.join(" | ") + " |",
  );
  process.stdout.write(await format(lines.join("\n"), { parser: "markdown" }));
}

for (const engine of ["dagre", "elk"])
  for (const width of ["natural", "39"])
    for (const variant of ["A", "B"])
      groups.push(compare(engine, width, variant));

switch (process.argv[2]) {
  case "facts":
    await table(["Fact", "Count over 23 maps"], factRows());
    break;
  case "results":
    await table(
      [
        "Engine",
        "Width (em)",
        "Variant",
        "OK",
        "Refused",
        "Timeout",
        "Hard (Δ)",
        "Crossings (Δ)",
        "Bends (Δ)",
        "Mean translated distance per box (Δ)",
        "Rank (Δ pairs / pp)",
        "Within (Δ pairs / pp)",
        "Width order",
        "Height order",
        "Median ms (OK)",
        "Losses",
      ],
      groups.map(results),
    );
    break;
  case "losses":
    await table(
      [
        "Map",
        "Engine",
        "Width (em)",
        "Variant",
        "Δ rank (pp)",
        "Δ within (pp, — if no pairs)",
        "Δ hard",
      ],
      losses,
    );
    break;
  case "decision":
    console.log(decision());
    break;
  default:
    throw new Error("Use facts, results, losses or decision");
}
