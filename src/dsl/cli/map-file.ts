import { describeHintDefects } from "../../layout/defect-words.js";
/// <reference types="node" />
import { readFileSync } from "node:fs";
import { dagreEngine } from "../../layout/dagre.js";
import {
  check,
  describeDefects,
  layout,
  type LayoutReport,
} from "../../layout/index.js";
import {
  ResolvedMapSchema,
  SourceMapSchema,
  type ResolvedMap,
  type SourceMap,
} from "../../schema.js";
import { placeHints } from "../adapter.js";
import { DslModelError } from "../errors.js";
import { hintWarnings } from "../hint-warnings.js";
import type { LayoutOptions } from "../../layout/types.js";
import type { Program } from "../program.js";
import { sizeWarning } from "./map-size.js";
import type { CheckOutput } from "./diagnostics.js";
import { namedDefects } from "./drawing-defects.js";
import { drawingNames } from "./drawing-names.js";
import {
  mapError,
  type MapDiagnostic,
  referenceDiagnostics,
  schemaDiagnostics,
} from "./map-diagnostics.js";

type Diagnostic = MapDiagnostic | DslModelError;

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

const mapDefects = (report: LayoutReport) =>
  describeDefects(report).map((text) => mapError("drawing-defect", text));

/** Lay the map out at its natural width; its size, or its hard defects. */
async function inspectDrawing(
  map: SourceMap | ResolvedMap,
  options: LayoutOptions,
  defects: (report: LayoutReport) => Diagnostic[] = mapDefects,
): Promise<string | Diagnostic[]> {
  try {
    const report = check(map, await layout(map, dagreEngine, options));
    if (report.hard) return defects(report);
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
  errors: readonly Diagnostic[],
  output: CheckOutput,
) {
  for (const [i, { data, message, fix }] of errors.slice(0, SHOWN).entries()) {
    const path = "path" in data && data.path ? `${data.path}: ` : "";
    // A message with a place in a .cmp file already begins with the file.
    const start = data.span ? "FAIL  " : `FAIL  ${file}: `;
    output.line(`${i === 0 ? start : "      "}${path}${message}`);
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
  const map = readMap(file);
  if (Array.isArray(map)) return report(file, map, output);
  const references = referenceDiagnostics(map);
  if (references.length) return report(file, references, output);
  const warning = sizeWarning(map);
  if (warning) output.warning(file, warning);
  return report(
    file,
    await inspectDrawing(map, {
      onUnsupportedHints: hintWarnings(
        (warning) => output.warning(file, warning),
        undefined,
        undefined,
        describeHintDefects,
      ),
    }),
    output,
  );
}

/** Check the drawing of a process whose scenarios have passed. */
export async function checkDrawing(
  file: string,
  program: Program,
  map: SourceMap,
  output: CheckOutput,
): Promise<boolean> {
  const warning = sizeWarning(map);
  if (warning) output.warning(file, { ...warning, path: undefined });
  const names = drawingNames(program, map);
  return report(
    file,
    await inspectDrawing(
      map,
      {
        onUnsupportedHints: hintWarnings(
          (warning) => output.warning(file, warning),
          placeHints(program, map.nodes).map(({ place }) => place),
          names,
          describeHintDefects,
        ),
      },
      (drawn) =>
        namedDefects(drawn, names, describeDefects).map(
          ({ message, span }) =>
            new DslModelError(message, span, undefined, {
              code: "drawing-defect",
            }),
        ),
    ),
    output,
    "drawing, ",
  );
}

function report(
  file: string,
  result: string | Diagnostic[],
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
