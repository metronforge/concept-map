import { describeHintDefects } from "../layout/defect-words.js";
// A self-contained HTML page: the map laid out with dagre, rendered on the
// server, with the concept-map player and stylesheet inlined.

/// <reference types="node" />
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { viewport } from "../schema/viewport.js";
import { escapeHtml } from "../render/inline.js";
import { renderFigure } from "../render/figure.js";
import {
  check,
  describeDefects,
  layout,
  type LayoutReport,
} from "../layout/index.js";
import { dagreEngine } from "../layout/dagre.js";
import { hintWarnings, type HintWarning } from "./hint-warnings.js";
import { placeHints, toSourceMap } from "./adapter.js";
import { namedDefects } from "./cli/drawing-defects.js";
import { drawingNames, type NameOf } from "./cli/drawing-names.js";
import type { Trace } from "./interpreter.js";
import { DslModelError } from "./errors.js";
import type { Program } from "./program.js";

const here = dirname(fileURLToPath(import.meta.url));

function stylesheet(width: number): string {
  const base = readFileSync(
    fileURLToPath(import.meta.resolve("@metronforge/concept-map/css")),
    "utf8",
  );
  return `${base}\nbody { margin: 0; padding: 1rem; font-family: system-ui, sans-serif; }
#map-host { container-type: inline-size; max-width: 52rem; margin: 0 auto; }
#map-host .map svg:not([font-size]) { min-width: ${width}px; }
#map-host .map-figure {
  grid-template-columns: minmax(0, 1fr);
  grid-template-areas: "map" "head" "more";
  grid-template-rows: auto;
  row-gap: 12px;
}
#map-host .map-figure > section { display: block; }
`;
}

function playerScript(): string {
  // The build emits a self-contained browser script beside this module.
  return readFileSync(join(here, "preview-player.js"), "utf8").replace(
    /<\/script/gi,
    "<\\/script",
  );
}

/** The same words and places as the drawing check prints. */
function defectLines(report: LayoutReport, names: NameOf): string[] {
  return namedDefects(report, names, describeDefects).map(
    ({ message, span }) => new DslModelError(message, span).message,
  );
}

/** One offline page, and the hard defects of its drawing. */
export async function previewPage(
  program: Program,
  traces: readonly Trace[],
  title: string,
  warn?: (warning: HintWarning) => void,
): Promise<{ html: string; defects: string[] }> {
  const source = toSourceMap(program, traces, title);
  const names = drawingNames(program, source);
  const places = placeHints(program, source.nodes).map(({ place }) => place);
  const onUnsupportedHints =
    warn && hintWarnings(warn, places, names, describeHintDefects);
  const resolved = await layout(source, dagreEngine, { onUnsupportedHints });
  const width = viewport(resolved.viewBox)[2];
  const figure = renderFigure(resolved, { id: source.id, fit: true });
  const script = playerScript();
  const sourceJson = JSON.stringify(source).replace(/</g, "\\u003c");
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
${stylesheet(width)}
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
  return { html, defects: defectLines(check(source, resolved), names) };
}
