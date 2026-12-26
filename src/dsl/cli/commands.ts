/// <reference types="node" />
import { readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import type { SourceMap } from "../../schema.js";
import { variables } from "../adapter/variables.js";
import type { Trace } from "../interpreter.js";
import { toSourceMap } from "../adapter.js";
import { DslError, errorMessages } from "../errors.js";
import { warningLine } from "../hint-warnings.js";
import type { CheckOutput } from "./diagnostics.js";
import { runAll, runScenario } from "../interpreter.js";
import { parse } from "../parser.js";
import type { Program } from "../program.js";
import { severalOrders } from "./order-graph.js";
import { isMapFile, loadProgram } from "./read.js";
import { print } from "../print/index.js";

const titleOf = (file: string) => basename(file, ".cmp");

export function format(files: string[], checkOnly: boolean): number {
  let status = 0;
  let needsFormatting = false;
  for (const file of files) {
    try {
      const source = readFileSync(file, "utf8");
      const formatted = print(parse(source, file));
      if (source === formatted) continue;
      if (checkOnly) {
        console.log(file);
        needsFormatting = true;
        status = 1;
      } else {
        writeFileSync(file, formatted);
      }
    } catch (error) {
      if (!(
        error instanceof DslError ||
        (error instanceof Error && "code" in error)
      ))
        throw error;
      for (const line of error instanceof DslError
        ? errorMessages(error)
        : [error.message])
        console.error(line);
      status = 1;
    }
  }
  if (needsFormatting) console.error('run "concept-map fmt" with these files.');
  return status;
}

function reportOmitted(file: string, traces: readonly Trace[]): void {
  for (const trace of traces) {
    const { omitted } = variables(trace);
    if (omitted)
      console.error(
        `${file}: scenario "${trace.scenario}": ${omitted} ${omitted === 1 ? "variable" : "variables"} left out of the table`,
      );
  }
}

/** Every scenario starts afresh, so a failed one does not hide the next. */
function checkProcess(file: string, output: CheckOutput): boolean {
  let all = true;
  const loaded = output.passes(file, () => {
    const program = loadProgram(file, true);
    for (const scenario of program.scenarios) {
      const passed = output.passes(file, () => {
        const trace = runScenario(program, scenario);
        if (!output.json) reportOmitted(file, [trace]);
        const end = trace.end === undefined ? "" : ` -> ${trace.end}`;
        const others = severalOrders(scenario)
          ? "; one order checked, --all-orders tries the others"
          : "";
        output.line(
          `ok    ${file}: "${trace.scenario}" (${trace.steps.length} steps)${end}${others}`,
        );
      });
      all &&= passed;
    }
    if (program.scenarios.length === 0)
      output.line(`ok    ${file}: no scenarios`);
  });
  return loaded && all;
}

async function checkProcessDrawing(
  file: string,
  output: CheckOutput,
): Promise<boolean> {
  let map: SourceMap | undefined;
  let program: Program | undefined;
  const mapped = output.passes(file, () => {
    program = loadProgram(file);
    // A library has nothing to draw.
    if (program.scenarios.length)
      map = toSourceMap(program, runAll(program), titleOf(file));
  });
  if (!program || !map) return mapped;
  const { checkDrawing } = await import("./map-file.js");
  return checkDrawing(file, program, map, output);
}

export async function check(
  files: string[],
  output: CheckOutput,
  drawing = false,
): Promise<number> {
  let failed = 0;
  for (const file of files) {
    output.file(file);
    if (isMapFile(file)) {
      const { checkMapFile } = await import("./map-file.js");
      if (!(await checkMapFile(file, output))) failed++;
      continue;
    }
    if (
      !checkProcess(file, output) ||
      (drawing && !(await checkProcessDrawing(file, output)))
    )
      failed++;
  }
  return failed === 0 ? 0 : 1;
}

export function compile(file: string): number {
  console.log(JSON.stringify(loadProgram(file), null, 2));
  return 0;
}

export function printMap(file: string): number {
  const program = loadProgram(file);
  const traces = runAll(program);
  reportOmitted(file, traces);
  console.log(
    JSON.stringify(toSourceMap(program, traces, titleOf(file)), null, 2),
  );
  return 0;
}

export async function preview(
  file: string,
  flag?: string,
  out?: string,
): Promise<number> {
  const program = loadProgram(file);
  const { previewPage } = await import("../preview.js");
  const traces = runAll(program);
  reportOmitted(file, traces);
  const { html, defects } = await previewPage(
    program,
    traces,
    titleOf(file),
    (notice) => console.error(warningLine(file, notice)),
  );
  const target =
    flag === "-o" && out !== undefined
      ? out
      : file.replace(/\.cmp$/, "") + ".html";
  writeFileSync(target, html);
  console.log(`wrote ${target}`);
  for (const defect of defects) console.error(`warning: ${defect}`);
  return 0;
}

export async function watch(
  file: string,
  flag?: string,
  port?: string,
): Promise<number> {
  const { watchPreview } = await import("../watch.js");
  watchPreview(
    file,
    flag === "--port" && port !== undefined ? Number(port) : 4321,
  );
  return 0;
}

export { run } from "./run.js";
