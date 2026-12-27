import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { SourceMapSchema, renderSvg } from "@metronforge/concept-map";
import { layout } from "@metronforge/concept-map/layout";
import { dagreEngine } from "@metronforge/concept-map/layout/dagre";
import { timeline } from "@metronforge/concept-map/timeline";

const [, , output = "frames", fpsArg = "25", ...indices] = process.argv;
const fps = Number(fpsArg);
if (!Number.isFinite(fps) || fps <= 0)
  throw new Error("Expected a positive frame rate");
const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const [json, css] = await Promise.all([
  read("../agent/map.json"),
  read("../../css/concept-map.css"),
]);
const map = await layout(SourceMapSchema.parse(JSON.parse(json)), dagreEngine);
const line = timeline(map);
const count = Math.floor((line.duration * fps) / 1000) + 1;
const frames = indices.length
  ? indices.map(Number)
  : Array.from({ length: count }, (_, i) => i);
const directory = resolve(output);
await mkdir(directory, { recursive: true });
for (const frame of frames) {
  if (!Number.isSafeInteger(frame) || frame < 0 || frame >= count)
    throw new Error(`Frame ${frame} is outside 0–${count - 1}`);
  const moment = line.at((frame * 1000) / fps);
  const svg = renderSvg(map, { moment }).replace(
    /^<svg ([^>]+)>/,
    `<svg xmlns="http://www.w3.org/2000/svg" class="map-ui map" $1><style><![CDATA[${css}\nsvg.map{font:10.5px sans-serif;background:var(--cmap-bg,#fff)}]]></style>`,
  );
  const file = `frame-${String(frame).padStart(6, "0")}.svg`;
  await writeFile(join(directory, file), svg);
}
