import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { SourceMapSchema } from "../dist/schema.js";
import { check, isLayoutError, layout } from "../dist/layout/index.js";
import { dagreEngine } from "../dist/layout/dagre.js";
import { elkEngine } from "../dist/layout/elk.js";
import { polylines } from "../dist/layout/stages/paths.js";
import { viewport } from "../dist/schema/viewport.js";

const engines = { dagre: dagreEngine, elk: elkEngine };
const deadline = 60_000;
const execute = promisify(execFile);

function pairs(shape, count) {
  const result = [];
  for (let next = 1; next < count; next++) {
    if (shape === "dense") {
      // Eight forward neighbours give 1,564 edges at 200 nodes, below the format cap.
      for (let from = Math.max(0, next - 8); from < next; from++)
        result.push([from, next]);
    } else {
      const from = shape === "tree" ? Math.floor((next - 1) / 2) : next - 1;
      result.push([from, next]);
      if (shape === "returns" && next >= 5 && next % 5 === 0)
        result.push([next, Math.max(0, next - 7)]);
    }
  }
  return result;
}

export function scaleMap({ shape, count, pins }) {
  const ids = Array.from({ length: count }, (_, index) => "n" + index);
  const nodes = Object.fromEntries(
    ids.map((id, index) => [id, { label: "Node " + index, layer: "body" }]),
  );
  const bySource = new Map(ids.map((id) => [id, []]));
  const edges = Object.fromEntries(
    pairs(shape, count).map(([start, finish], index) => {
      const from = ids[start];
      const edge = "e" + index;
      bySource.get(from).push(edge);
      return [edge, { from, to: ids[finish], label: "Edge " + index }];
    }),
  );
  const steps = [{ id: "boxes", title: "Show the boxes", text: "", show: ids }];
  for (const [id, outgoing] of bySource) {
    if (outgoing.length)
      steps.push({
        id: "from-" + id,
        title: "Follow " + id,
        text: "",
        current: [id],
        edges: outgoing,
      });
  }
  const hints = ids.map((node, index) => ({
    kind: "pin",
    strength: "required",
    node,
    at: [(index % 8) * 180 + 100, Math.floor(index / 8) * 140 + 80],
  }));
  return SourceMapSchema.parse({
    format: 3,
    id: "layout-scale",
    title: "Layout scale",
    layers: { body: { label: "Body" } },
    nodes,
    edges,
    ...(pins ? { layout: { hints } } : {}),
    scenarios: [{ id: "read", label: "Read", steps }],
  });
}

export function scaleCases() {
  const cases = [];
  for (const count of [15, 30, 60, 100, 200])
    for (const shape of ["tree", "returns", "dense"])
      for (const engine of Object.keys(engines))
        for (const widthEm of [null, 39])
          for (const pins of [false, true])
            cases.push({ count, shape, engine, widthEm, pins });
  return cases;
}

function defectClasses(report) {
  const count = (contacts) =>
    contacts.filter(({ band }) => band === "defect").length;
  return {
    labelLabel: count(report.labels.labels),
    labelLine: count(report.labels.lines),
    labelBox: count(report.labels.boxes),
    numberLabel: count(report.steps.labels),
    numberBox: count(report.steps.boxes),
    numberNumber: count(report.steps.steps),
    lineBox: count(report.lines.boxes),
    lineShared: report.lines.shared.length,
    boxBox: report.overlaps.length,
    route: report.routes.length,
    viewport: report.viewport.length,
    required: report.constraints.filter(
      ({ strength, holds }) => strength === "required" && holds === false,
    ).length,
  };
}

function slanted(edges) {
  let count = 0;
  for (const { path } of Object.values(edges)) {
    for (const line of polylines(path, true)) {
      for (let index = 1; index < line.length; index++) {
        const [x, y] = line[index - 1];
        const [u, v] = line[index];
        if (Math.abs(x - u) > 1e-6 && Math.abs(y - v) > 1e-6) count++;
      }
    }
  }
  return count;
}

async function measure(input) {
  const source = scaleMap(input);
  const edges = Object.keys(source.edges).length;
  const start = performance.now();
  try {
    const drawing = await layout(source, engines[input.engine], {
      widthEm: input.widthEm ?? undefined,
    });
    const ms = performance.now() - start;
    const [, , width] = viewport(drawing.viewBox);
    const textSize =
      input.widthEm === null ? 10.5 : Math.max(10.5, width / input.widthEm);
    const report = check(source, drawing, { textSize });
    return {
      ...input,
      status: "drawn",
      edges,
      ms,
      hard: report.hard,
      classes: defectClasses(report),
      crossings: report.crossings.count,
      slanted: slanted(drawing.edges),
    };
  } catch (error) {
    if (!isLayoutError(error)) throw error;
    return {
      ...input,
      edges,
      status: error.kind,
      ms: performance.now() - start,
    };
  }
}

const script = fileURLToPath(import.meta.url);
export async function runScaleCase(input) {
  try {
    const { stdout } = await execute(
      process.execPath,
      [script, "--case", JSON.stringify(input)],
      {
        timeout: deadline,
        killSignal: "SIGKILL",
      },
    );
    return JSON.parse(stdout);
  } catch (error) {
    if (error.killed && error.signal === "SIGKILL")
      return { ...input, status: "timeout", ms: deadline };
    throw error;
  }
}

async function main(args) {
  if (args[0] === "--case") {
    console.log(JSON.stringify(await measure(JSON.parse(args[1]))));
    return;
  }
  const cases = args.length
    ? scaleCases().filter(({ count }) => args.includes(String(count)))
    : scaleCases();
  for (const input of cases)
    console.log(JSON.stringify(await runScaleCase(input)));
}

if (process.argv[1] === script) await main(process.argv.slice(2));
