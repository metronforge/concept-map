import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { parseArgs } from "node:util";
import { SourceMapSchema } from "../../../dist/schema.js";
import { layout } from "../../../dist/layout/index.js";
import { dagreEngine } from "../../../dist/layout/dagre.js";
import { elkEngine } from "../../../dist/layout/elk.js";
import { bookMaps, stripGeometry } from "../../comparison/maps.mjs";
import { geometryMetrics } from "../../comparison/metrics.mjs";

// pinDistances and sketchOrder copied verbatim from scripts/sketches/score.mjs.
function pinDistances(source, resolved) {
  const offsets = source.layout.hints
    .filter((hint) => hint.kind === "pin")
    .map(({ node, at }) => {
      const [x, y, width, height] = resolved.nodes[node].box;
      return [x + width / 2 - at[0], y + height / 2 - at[1]];
    });
  const offset = [0, 1].map(
    (axis) =>
      offsets.reduce((sum, point) => sum + point[axis], 0) / offsets.length,
  );
  const distances = (shift) =>
    offsets.map(([x, y]) => Math.hypot(x - shift[0], y - shift[1]));
  const summary = (values) => ({
    mean: values.reduce((sum, value) => sum + value, 0) / values.length,
    max: Math.max(...values),
  });
  return {
    absolute: summary(distances([0, 0])),
    afterTranslation: summary(distances(offset)),
  };
}

function sketchOrder(source, hand, resolved) {
  const rankAxis = source.direction === "right" ? 0 : 1;
  const crossAxis = 1 - rankAxis;
  const centre = (box, axis) => box[axis] + box[axis + 2] / 2;
  const ids = Object.keys(hand.nodes);
  const rank = { matching: 0, pairs: 0 };
  const withinRank = { matching: 0, pairs: 0 };
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const first = hand.nodes[ids[i]].box;
      const second = hand.nodes[ids[j]].box;
      const axis =
        centre(first, rankAxis) === centre(second, rankAxis)
          ? crossAxis
          : rankAxis;
      const count = axis === rankAxis ? rank : withinRank;
      const handOrder = Math.sign(centre(first, axis) - centre(second, axis));
      if (handOrder === 0) continue;
      const drawnOrder = Math.sign(
        centre(resolved.nodes[ids[i]].box, axis) -
          centre(resolved.nodes[ids[j]].box, axis),
      );
      count.pairs++;
      if (drawnOrder === handOrder) count.matching++;
    }
  }
  return {
    rank: { ...rank, share: rank.pairs ? rank.matching / rank.pairs : null },
    withinRank: {
      ...withinRank,
      share: withinRank.pairs ? withinRank.matching / withinRank.pairs : null,
    },
  };
}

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

function prepare({ id, manual }, variant) {
  const source = stripGeometry(manual);
  const { hints: facts, pins, counts } = factsFor(manual);
  const hints = [...(source.layout?.hints ?? []), ...facts];
  if (variant === "B") hints.push(...pins);
  const parsed = SourceMapSchema.safeParse({
    ...source,
    layout: { ...source.layout, hints },
  });
  if (!parsed.success) {
    const index = parsed.error.issues[0].path[2];
    console.error(id, hints[index] ?? hints, parsed.error.message);
    process.exit(2);
  }
  return { id, manual, source: parsed.data, pins, counts };
}

async function measure({ manual, source, pins }, engine, width) {
  const adapter = engine === "dagre" ? dagreEngine : elkEngine;
  const widthEm = width === "natural" ? undefined : Number(width);
  let drawn;
  const start = performance.now();
  try {
    drawn = await layout(source, adapter, { widthEm });
  } catch (error) {
    return {
      status: "refused",
      layoutMs: performance.now() - start,
      error: error.name,
      message: error.message,
    };
  }
  const layoutMs = performance.now() - start;
  const { hard, crossings, bends } = geometryMetrics(source, drawn);
  return {
    status: "ok",
    layoutMs,
    hardDefects: hard,
    crossings,
    bends,
    // Score both against the hand centres, even when no pin was sent to layout.
    distance: pinDistances({ layout: { hints: pins } }, drawn).afterTranslation
      .mean,
    ...sketchOrder(source, manual, drawn),
    widths: sizeOrder(manual, drawn, 2),
    heights: sizeOrder(manual, drawn, 3),
  };
}

const cache = ".cache/sketch-facts";
const {
  values: { engine, width, variant, map, child },
} = parseArgs({
  options: {
    engine: { type: "string" },
    width: { type: "string", default: "natural" },
    variant: { type: "string" },
    map: { type: "string", multiple: true, default: [] },
    child: { type: "boolean" },
  },
});
if (
  !["dagre", "elk"].includes(engine) ||
  !["natural", "39"].includes(width) ||
  !["A", "B"].includes(variant)
)
  throw new Error(
    "Use --engine dagre|elk --variant A|B [--width natural|39] [--map id ...]",
  );
const maps = bookMaps();
if (map.some((id) => !maps.some((m) => m.id === id)))
  throw new Error("Unknown book map");
const selected = maps.filter((m) => !map.length || map.includes(m.id));
const name = `${engine}-${width}-${variant}`;

function runChild(id) {
  const tmp = `${cache}/${name}-${process.pid}.tmp`;
  const fd = openSync(tmp, "w");
  try {
    const start = performance.now();
    const run = spawnSync(
      process.execPath,
      [
        import.meta.filename,
        "--child",
        "--engine",
        engine,
        "--width",
        width,
        "--variant",
        variant,
        "--map",
        id,
      ],
      {
        stdio: ["ignore", fd, "inherit"],
        timeout: 120000,
        killSignal: "SIGKILL",
      },
    );
    const seconds = (performance.now() - start) / 1000;
    if (run.error?.code === "ETIMEDOUT")
      return { status: "timeout", seconds: 120 };
    if (run.error) throw run.error;
    if (run.status !== 0) process.exitCode = run.status ?? 1;
    else return { ...JSON.parse(readFileSync(tmp, "utf8")), seconds };
  } finally {
    closeSync(fd);
    rmSync(tmp);
  }
}

function runBatch() {
  mkdirSync(cache, { recursive: true });
  const path = `${cache}/${name}.jsonl`;
  const existing = existsSync(path)
    ? readFileSync(path, "utf8").split("\n").filter(Boolean).map(JSON.parse)
    : [];
  const pending = selected.filter(
    (m) => !existing.some((row) => row.id === m.id),
  );
  // Validate the entire batch before starting any layout.
  for (const { id, counts } of pending.map((m) => prepare(m, variant))) {
    if (process.uptime() > 475) {
      console.error("Resume with the same command or split with --map.");
      process.exitCode = 75;
      return;
    }
    const result = runChild(id);
    if (!result) return;
    const row = { id, engine, width, variant, facts: counts, ...result };
    appendFileSync(path, JSON.stringify(row) + "\n");
    console.log(name, id, result.status, result.seconds.toFixed(2));
  }
}

if (child) {
  if (selected.length !== 1) throw new Error("One map per child");
  writeFileSync(
    1,
    JSON.stringify(await measure(prepare(selected[0], variant), engine, width)),
  );
} else runBatch();
