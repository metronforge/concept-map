import {
  check,
  layout,
  fontTableMeasurer,
} from "../../../dist/layout/index.js";
import { atWidth } from "../../../dist/layout/width.js";
import { dagreEngine } from "../../../dist/layout/dagre.js";
import { elkEngine } from "../../../dist/layout/elk.js";

const {
  appendFileSync,
  existsSync,
  readFileSync,
  writeFileSync,
  openSync,
  closeSync,
  unlinkSync,
} = process.getBuiltinModule("node:fs");
const cache = ".cache/presentation-scale";
const { values } = process.getBuiltinModule("node:util").parseArgs({
  options: {
    engine: { type: "string" },
    width: { type: "string" },
    map: { type: "string", multiple: true },
    stage: { type: "string" },
    base: { type: "boolean" },
    case: { type: "string" },
  },
});
if (values.stage && !["plain", "sketch", "mixed"].includes(values.stage))
  throw new Error("Unknown stage");
const engine = values.engine;
const width = Number(values.width);
const baseline = engine === "dagre" && width === 39;
if (!(
  (engine === "dagre" && [30, 39, 50, 60].includes(width)) ||
  (engine === "elk" && width === 39)
))
  throw new Error(
    "Use --engine dagre --width 30|39|50|60 or --engine elk --width 39",
  );

function readRows(name) {
  const path = `${cache}/${name}.jsonl`;
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8")
    .trim()
    .split("\n")
    .filter(Boolean)
    .map(JSON.parse);
}

function groups(report) {
  const { steps, labels, lines } = report;
  const numbers = [...steps.steps, ...steps.labels, ...steps.boxes];
  const touches = (prefix) => (c) =>
    c.a.startsWith(prefix) || c.b.startsWith(prefix);
  return {
    visit: numbers.filter(
      (c) => touches("node-step:")(c) || touches("node-row-end:")(c),
    ),
    callout: numbers.filter(touches("callout:")),
    // nodeTextContacts requires Drawn, Judge and a NodeTextMeasurer, which
    // check() does not return. Missing node ink counts are distinct from zero.
    nodeText: null,
    labelLine: labels.lines,
    labelBox: labels.boxes,
    labelLabel: labels.labels,
    lineBox: lines.boxes,
    stepStep: steps.steps.filter((c) => !touches("callout:")(c)),
  };
}

function count(contacts, naturalOnly = false) {
  return Object.fromEntries(
    Object.entries(contacts).map(([kind, list]) => [
      kind,
      list &&
        ["defect", "tight"].map(
          (band) =>
            list.filter(
              (c) => c.band === band && (!naturalOnly || c.alsoAtNaturalWidth),
            ).length,
        ),
    ]),
  );
}

function allContacts({ steps, labels, lines }) {
  return [steps, labels, lines].flatMap(Object.values).flat();
}

function pair(contact) {
  return JSON.stringify([contact.a, contact.b].sort());
}

function attachment(id) {
  return /^(node-step|node-row-end|callout):/.test(id);
}

async function checkCase({ source, fixed, natural: original }) {
  const before = check(source, original, { textSize: 10.5 });
  const naturalDefects = new Set(
    allContacts(before)
      .filter((c) => c.band === "defect")
      .map(pair),
  );
  const textSize = Math.max(fixed, 10.5);
  let report = before;
  if (fixed > 10.5) {
    const measureLabel = atWidth(
      fontTableMeasurer,
      { viewBox: [textSize, 1] },
      1,
    );
    const drawing = await layout(
      source,
      engine === "dagre" ? dagreEngine : elkEngine,
      { measureLabel },
    );
    report = check(source, drawing, { textSize });
  }
  const contacts = groups(report);
  for (const contact of allContacts(report)) {
    contact.alsoAtNaturalWidth = naturalDefects.has(pair(contact));
  }
  const defect = allContacts(report).find(
    (c) => c.band === "defect" && (attachment(c.a) || attachment(c.b)),
  );
  return {
    fixed,
    textSize,
    contacts,
    counts: count(contacts),
    also: count(contacts, true),
    defect,
  };
}

function timedCheck(key, sourceFile, destination) {
  const tmp = `${destination}.${process.pid}.tmp`;
  const fd = openSync(tmp, "w");
  try {
    const start = performance.now();
    const child = process
      .getBuiltinModule("node:child_process")
      .spawnSync(
        process.execPath,
        [
          process.argv[1],
          "--engine",
          engine,
          "--width",
          String(width),
          "--case",
          JSON.stringify({ sourceFile, ...key }),
        ],
        {
          timeout: 120000,
          killSignal: "SIGKILL",
          stdio: ["ignore", fd, "inherit"],
        },
      );
    const seconds = (performance.now() - start) / 1000;
    if (child.error?.code === "ETIMEDOUT")
      return { ...key, status: "timeout", seconds: 120 };
    if (child.error) throw child.error;
    if (child.status !== 0)
      throw new Error("Child exit " + (child.signal ?? child.status));
    return {
      ...key,
      status: "ok",
      seconds,
      ...JSON.parse(readFileSync(tmp, "utf8")),
    };
  } finally {
    closeSync(fd);
    unlinkSync(tmp);
  }
}

function totals(rows, field = "counts") {
  const sum = {};
  for (const row of rows) {
    const counts = row[field];
    if (!counts) continue;
    for (const [kind, pair] of Object.entries(counts)) {
      if (!pair) continue;
      sum[kind] ??= [0, 0];
      sum[kind][0] += pair[0];
      sum[kind][1] += pair[1];
    }
  }
  return sum;
}

const name = `contacts-${engine}-${width}`;
const destination = `${cache}/${name}.jsonl`;
const input = `reachability-${engine}-${width}`;

function compare(
  rows,
  factor,
  direction = "authored",
  stage = "plain",
  sourceFile = input,
) {
  if (values.stage && values.stage !== stage) return;
  const cases = readRows(sourceFile);
  if (!cases.length) throw new Error("Missing Q1 data for " + sourceFile);
  for (const row of cases) {
    if (
      row.direction !== direction ||
      row.stage !== stage ||
      row.status !== "converged"
    )
      continue;
    if (values.map && !values.map.includes(row.id)) continue;
    const previous = rows.find((r) => r.factor === factor && r.id === row.id);
    if (previous) continue;
    if (performance.now() > 475000) process.exit(75);
    const key = { id: row.id, engine, width, direction, stage, factor };
    const result = timedCheck(key, sourceFile, destination);
    appendFileSync(destination, JSON.stringify(result) + "\n");
    rows.push(result);
    console.log(
      row.id,
      engine,
      width,
      "em",
      direction,
      stage,
      "s* =",
      row.fixed,
      result.status,
    );
    if (factor === "base" && result.defect) {
      console.error(
        "STOP: reachable base defect",
        JSON.stringify(result.defect),
      );
      process.exit(1);
    }
  }
}

function summarize(rows) {
  const reference = totals(
    readRows("contacts-dagre-39").filter((r) => r.factor === "base"),
  );
  for (const factor of new Set(rows.map((r) => r.factor))) {
    const checked = rows.filter(
      (r) => r.factor === factor && r.status === "ok",
    );
    const also = totals(checked, "also");
    const cells = Object.entries(totals(checked)).map(([kind, pair]) => {
      const counts = pair.map((n, i) =>
        factor === "base" ? n : n - reference[kind][i],
      );
      return `${kind}=${counts.join("/")} also=${also[kind].join("/")}`;
    });
    console.log(factor, checked.length, ...cells);
  }
}

if (values.case) {
  const { sourceFile, id, stage, direction } = JSON.parse(values.case);
  const row = readRows(sourceFile).find(
    (r) => r.id === id && r.stage === stage && r.direction === direction,
  );
  try {
    writeFileSync(1, JSON.stringify(await checkCase(row)));
  } catch (error) {
    if (!error.kind) throw error;
    writeFileSync(
      1,
      JSON.stringify({
        status: "failed",
        error: error.kind,
        reason: error.message,
      }),
    );
  }
} else {
  const rows = readRows(name);
  if (baseline) {
    compare(rows, "base");
    if (!values.base) {
      compare(rows, "flipped", "flipped");
      compare(rows, "sketch", "authored", "sketch");
      compare(rows, "mixed", "authored", "mixed");
      for (const control of ["badges-off", "callouts-off"])
        compare(rows, control, "authored", "plain", `${input}-${control}`);
    }
  } else compare(rows, engine === "elk" ? "elk" : `${width}em`);
  summarize(rows);
}
