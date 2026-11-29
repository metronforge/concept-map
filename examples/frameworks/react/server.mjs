import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { ResolvedMapSchema, renderFigure } from "@metronforge/concept-map";

const data = JSON.parse(await readFile(new URL("./map.json", import.meta.url)));
const map = ResolvedMapSchema.parse(data);
const element = createElement("concept-map", {
  dangerouslySetInnerHTML: { __html: renderFigure(map) },
});
process.stdout.write(renderToString(element));
