// After npm run build, compare by default. Only --approve writes the fixtures.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { dagreEngine } from "../../dist/layout/dagre.js";
import { drawingFacts } from "../../dist/layout/drawing-facts.js";
import { elkEngine } from "../../dist/layout/elk.js";
import { layout } from "../../dist/layout/index.js";
import { fontTableMeasurer } from "../../dist/layout/measure.js";
import { routingPolicy } from "../../dist/layout/screen-drawing.js";
import { measureSketch } from "../../dist/layout/sketch-measures.js";
import { reportDistance } from "../../dist/layout/stages/report-distance.js";
import { isVisitContact } from "../../dist/layout/stages/visit-contacts.js";
import { atWidth } from "../../dist/layout/width.js";
import { bookMaps, sketchSource } from "../comparison/maps.mjs";
import { compareCase } from "./baseline-comparison.mjs";

const directory = "test/fixtures/drawing-baseline";

function pairRecords(facts) {
  const pairs = {},
    visits = {};
  for (const { id, contact, depth } of facts.pairs) {
    // Keep visits and shared segments for inspection, outside the guards.
    const group = isVisitContact(contact) ? visits : pairs;
    if (group[id] && group[id].depth >= depth) continue;
    const allowance = routingPolicy.allowance(contact);
    group[id] = { band: contact.band, depth, ...(allowance && { allowance }) };
  }
  const shared = Object.fromEntries(
    facts.shared.map(({ id, length }) => [id, length]),
  );
  return { pairs, visits, shared };
}

async function draw(manual, engine, widthEm) {
  const source = sketchSource(manual);
  const resolved = await layout(source, engine, { widthEm });
  const measure = atWidth(fontTableMeasurer, resolved, widthEm);
  const facts = drawingFacts(source, resolved, measure);
  const measures = measureSketch(source, resolved, fontTableMeasurer, widthEm);
  // Store the crossing count once, under its guarded name.
  if (facts.crossings !== measures.rawCrossings)
    throw new Error("Drawing facts and sketch measures disagree on crossings");
  return {
    ...pairRecords(facts),
    viewport: facts.viewport.sort(),
    broken: facts.constraints
      .filter(
        ({ verdict }) =>
          verdict.strength === "required" && verdict.holds === false,
      )
      .map(({ id }) => id)
      .sort(),
    ...measures,
    pinDistance: reportDistance(measures.pinDistance),
  };
}

function* groups() {
  const books = bookMaps();
  const maps = new Map(books.map(({ id, manual }) => [id, manual]));
  if (maps.size !== books.length) throw new Error("Duplicate book map id");
  for (const engine of [elkEngine, dagreEngine]) {
    for (const widthEm of [undefined, 39]) {
      const name = `${engine.name}-${widthEm ?? "natural"}`;
      const file = `${directory}/${name}.json`;
      yield { name, file, maps, engine, widthEm };
    }
  }
}

// The union also catches a drawing removed from the input collection.
export function* drawingChecks() {
  for (const { name, file, maps, engine, widthEm } of groups()) {
    const baseline = existsSync(file)
      ? JSON.parse(readFileSync(file, "utf8"))
      : {};
    const ids = new Set([...maps.keys(), ...Object.keys(baseline)]);
    for (const id of [...ids].sort()) {
      const label = `${name}/${id}`;
      yield {
        name: label,
        async run() {
          const after = maps.has(id)
            ? await draw(maps.get(id), engine, widthEm)
            : undefined;
          const result = compareCase(label, baseline[id], after);
          for (const line of result.improvements) console.log(line);
          return result.failures;
        },
      };
    }
  }
}

function sortedKeys(_, value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, value[key]]),
  );
}

async function approve() {
  const files = new Map();
  for (const { file, maps, engine, widthEm } of groups()) {
    if (maps.size !== 23) throw new Error("Expected 23 book maps");
    const records = {};
    for (const [id, manual] of maps)
      records[id] = await draw(manual, engine, widthEm);
    files.set(file, JSON.stringify(records, sortedKeys, 2) + "\n");
  }
  mkdirSync(directory, { recursive: true });
  for (const [file, contents] of files) {
    writeFileSync(file, contents);
    console.log(`Approved ${file}`);
  }
}

async function main(args) {
  if (args.length === 1 && args[0] === "--approve") return approve();
  if (args.length)
    throw new Error("Usage: node scripts/sketches/baseline.mjs [--approve]");
  let count = 0;
  for (const check of drawingChecks()) {
    const failures = await check.run();
    if (failures.length) process.exitCode = 1;
    for (const failure of failures) console.error(failure);
    count++;
  }
  if (count !== 92)
    throw new Error(`Expected 92 book drawings, checked ${count}`);
  console.log(`Checked ${count} book drawings`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await main(process.argv.slice(2));
