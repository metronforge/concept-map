import { readFile } from "node:fs/promises";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { ResolvedMapSchema, renderFigure } from "@metronforge/concept-map";

const data = JSON.parse(await readFile(new URL("./map.json", import.meta.url)));
const map = ResolvedMapSchema.parse(data);
const app = createSSRApp({
  render: () => h("concept-map", { innerHTML: renderFigure(map) }),
});
process.stdout.write(await renderToString(app));
