import { SourceMapSchema } from "../../dist/schema.js";
import { createHash } from "node:crypto";
import {
  check,
  isLayoutError,
  layout,
  layoutNarrow,
} from "../../dist/layout/index.js";
import { dagreEngine } from "../../dist/layout/dagre.js";
import { elkEngine } from "../../dist/layout/elk.js";
import { viewport } from "../../dist/schema/viewport.js";
import { routingCorpus } from "./corpus.mjs";
import { generatedRoutes } from "./generated.mjs";
import { routingRoom } from "../../dist/layout/route/route-room-gaps.js";
import { routingGeometry } from "./geometry.mjs";

const engines = { dagre: dagreEngine, elk: elkEngine };
const widths = [["natural"], ["39", 39], ["22.5", 22.5], ["narrow", 22.5]];

async function score(id, original, engine, presentation, width) {
  const input = process.argv.includes("--right-angled")
    ? { ...original, layout: { ...original.layout, routing: "right-angled" } }
    : original;
  const source = SourceMapSchema.parse(input);
  const start = performance.now();
  const time = () => (performance.now() - start).toFixed(2);
  const result = await draw(source, engines[engine], presentation, width);
  const ms = time();
  const { drawing, status } = result;
  if (!drawing) return { id, engine, presentation, ms, status };
  const [, , w, h] = viewport(drawing.viewBox);
  const textSize = Math.max(10.5, width ? w / width : 10.5);
  const quality = check(source, drawing, { textSize });
  return {
    id,
    engine,
    presentation,
    ...routingGeometry(drawing.edges),
    ...routingRoom(drawing, textSize / 10.5),
    area: w * h,
    crossings: quality.crossings.count,
    hard: quality.hard,
    ms,
    hash: createHash("sha256").update(JSON.stringify(drawing)).digest("hex"),
  };
}

async function draw(source, engine, presentation, width) {
  try {
    const drawing =
      presentation === "narrow"
        ? await layoutNarrow(source, engine, width)
        : await layout(source, engine, { widthEm: width });
    return { drawing, status: drawing ? "drawn" : "no drawing" };
  } catch (error) {
    if (!isLayoutError(error)) throw error;
    return { status: error.kind };
  }
}

function selection(flag, all) {
  const index = process.argv.indexOf(flag);
  return index < 0
    ? all
    : all.filter((name) => name === process.argv[index + 1]);
}

const rows = [];
const corpus = process.argv.includes("--generated")
  ? generatedRoutes()
  : routingCorpus();
for (const [id, map] of corpus)
  for (const engine of selection("--engine", Object.keys(engines)))
    for (const [name, width] of widths)
      if (
        selection(
          "--width",
          widths.map(([width]) => width),
        ).includes(name)
      )
        rows.push(await score(id, map, engine, name, width));
if (process.argv.includes("--json")) console.log(JSON.stringify(rows, null, 2));
else console.table(rows.map(({ hash, ...row }) => row));
