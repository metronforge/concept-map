// A self-contained HTML page: the map laid out with dagre, rendered on the
// server, with the concept-map player and stylesheet inlined.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { escapeHtml, renderFigure } from "@metronforge/concept-map";
import { layout } from "@metronforge/concept-map/layout";
import { dagreEngine } from "@metronforge/concept-map/layout/dagre";
import { toSourceMap } from "./adapter.js";
import type { Trace } from "./interpreter.js";
import type { Program } from "./program.js";

const here = dirname(fileURLToPath(import.meta.url));

function stylesheet(): string {
  return readFileSync(
    fileURLToPath(import.meta.resolve("@metronforge/concept-map/css")),
    "utf8",
  );
}

function playerScript(): string {
  // dist/src/preview.js -> dist/player.js
  return readFileSync(join(here, "..", "player.js"), "utf8");
}

export async function previewHtml(
  program: Program,
  traces: readonly Trace[],
  title: string,
): Promise<string> {
  const source = toSourceMap(program, traces, title);
  const resolved = await layout(source, dagreEngine);
  const figure = renderFigure(resolved, { id: source.id });
  const script = playerScript().replace(/<\/script/gi, "<\\/script");
  const sourceJson = JSON.stringify(source).replace(/</g, "\\u003c");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
${stylesheet()}
body { margin: 0; padding: 1rem; font-family: system-ui, sans-serif; }
#map-host { container-type: inline-size; max-width: 52rem; margin: 0 auto; overflow-x: auto; }
</style>
</head>
<body>
<main id="map-host">
${figure}
</main>
<script type="application/json" id="source-map">${sourceJson}</script>
<script>
${script}
</script>
</body>
</html>
`;
}
