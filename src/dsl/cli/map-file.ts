/// <reference types="node" />
import { readFileSync } from "node:fs";
import { dagreEngine } from "../../layout/dagre.js";
import { check, describeDefects, layout } from "../../layout/index.js";
import {
  ResolvedMapSchema,
  SourceMapSchema,
  type ResolvedMap,
  type SourceMap,
} from "../../schema.js";
import type { PlaceDecl } from "../ast.js";
import { hintWarnings } from "../hint-warnings.js";
import type { LayoutOptions } from "../../layout/types.js";
import type { CheckOutput } from "./diagnostics.js";
import {
  mapError,
  type MapDiagnostic,
  referenceDiagnostics,
  schemaDiagnostics,
} from "./map-diagnostics.js";

function readMap(file: string): SourceMap | ResolvedMap | MapDiagnostic[] {
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    return [mapError("read-failed", error.message)];
  }
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return [mapError("invalid-json", error.message)];
  }
  const schema =
    input !== null && typeof input === "object" && "viewBox" in input
      ? ResolvedMapSchema
      : SourceMapSchema;
  const result = schema.safeParse(input, { reportInput: true });
  return result.success
    ? result.data
    : schemaDiagnostics(result.error.issues, input);
}

async function inspect(
  file: string,
  options: LayoutOptions,
): Promise<string | MapDiagnostic[]> {
  const map = readMap(file);
  if (Array.isArray(map)) return map;
  const references = referenceDiagnostics(map);
  return references.length ? references : inspectDrawing(map, options);
}

/** Lay the map out at its natural width; its size, or its hard defects. */
export async function inspectDrawing(
  map: SourceMap | ResolvedMap,
  options: LayoutOptions,
): Promise<string | MapDiagnostic[]> {
  try {
    const report = check(map, await layout(map, dagreEngine, options));
    if (report.hard)
      return describeDefects(report).map((message) =>
        mapError("drawing-defect", message),
      );
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    return [mapError("drawing-defect", error.message)];
  }
  const count = (items: object, noun: string) => {
    const size = Object.keys(items).length;
    return `${size} ${noun}${size === 1 ? "" : "s"}`;
  };
  return [
    count(map.nodes, "node"),
    count(map.edges, "arrow"),
    count(map.scenarios, "scenario"),
  ].join(", ");
}

const SHOWN = 10;

function textReport(
  file: string,
  errors: readonly MapDiagnostic[],
  output: CheckOutput,
) {
  for (const [i, { data, message, fix }] of errors.slice(0, SHOWN).entries()) {
    const path = data.path ? `${data.path}: ` : "";
    output.line(`${i === 0 ? `FAIL  ${file}: ` : "      "}${path}${message}`);
    if (fix) output.line(`      fix: ${fix}`);
  }
  if (errors.length > SHOWN)
    output.line(`      and ${errors.length - SHOWN} more`);
}

/** Check one JSON map: its fields, names and drawing. */
export async function checkMapFile(
  file: string,
  output: CheckOutput,
): Promise<boolean> {
  return report(
    file,
    await inspect(file, {
      onUnsupportedHints: hintWarnings((warning) =>
        output.warning(file, warning),
      ),
    }),
    output,
  );
}

/** Check the drawing of a process whose scenarios have passed. */
export async function checkDrawing(
  file: string,
  map: SourceMap,
  output: CheckOutput,
  places: readonly PlaceDecl[],
): Promise<boolean> {
  return report(
    file,
    await inspectDrawing(map, {
      onUnsupportedHints: hintWarnings(
        (warning) => output.warning(file, warning),
        places,
      ),
    }),
    output,
    "drawing, ",
  );
}

function report(
  file: string,
  result: string | MapDiagnostic[],
  output: CheckOutput,
  what = "",
): boolean {
  if (typeof result === "string") {
    output.line(`ok    ${file}: ${what}${result}`);
    return true;
  }
  if (output.json) for (const error of result) output.error(file, error);
  else textReport(file, result, output);
  return false;
}
