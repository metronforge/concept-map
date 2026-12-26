/// <reference types="node" />
import { readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { variables } from "../adapter/variables.js";
import type { Trace } from "../interpreter.js";
import { toSourceMap } from "../adapter.js";
import { DslError, errorMessages } from "../errors.js";
import { runAll, runScenario } from "../interpreter.js";
import { parse } from "../parser.js";
import { isMapFile, loadProgram } from "./read.js";
import { print } from "../print/index.js";

const titleOf = (file: string) => basename(file, ".cmp");

export function format(files: string[], checkOnly: boolean): number {
  let status = 0;
  for (const file of files) {
    try {
      const source = readFileSync(file, "utf8");
      const formatted = print(parse(source, file));
      if (source === formatted) continue;
      if (checkOnly) {
        console.log(file);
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
      console.error(error.message);
      status = 1;
    }
  }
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

/** Runs `work` and prints the errors of the language that it throws. */
function passes(work: () => void): boolean {
  try {
    work();
    return true;
  } catch (error) {
    if (!(error instanceof DslError)) throw error;
    for (const message of errorMessages(error)) console.log(`FAIL  ${message}`);
    return false;
  }
}

/** Every scenario starts afresh, so a failed one does not hide the next. */
function checkProcess(file: string): boolean {
  let all = true;
  const loaded = passes(() => {
    const program = loadProgram(file);
    for (const scenario of program.scenarios) {
      const passed = passes(() => {
        const trace = runScenario(program, scenario);
        reportOmitted(file, [trace]);
        const end = trace.end === undefined ? "" : ` -> ${trace.end}`;
        console.log(
          `ok    ${file}: "${trace.scenario}" (${trace.steps.length} steps)${end}`,
        );
      });
      all &&= passed;
    }
    if (program.scenarios.length === 0)
      console.log(`ok    ${file}: no scenarios`);
  });
  return loaded && all;
}

export async function check(files: string[]): Promise<number> {
  let failed = 0;
  for (const file of files) {
    if (isMapFile(file)) {
      const { checkMapFile } = await import("./map-file.js");
      if (!(await checkMapFile(file))) failed++;
      continue;
    }
    if (!checkProcess(file)) failed++;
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
  const { previewHtml } = await import("../preview.js");
  const traces = runAll(program);
  reportOmitted(file, traces);
  const html = await previewHtml(program, traces, titleOf(file));
  const target =
    flag === "-o" && out !== undefined
      ? out
      : file.replace(/\.cmp$/, "") + ".html";
  writeFileSync(target, html);
  console.log(`wrote ${target}`);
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

export function run(file: string, flag?: string, name?: string): number {
  const program = loadProgram(file);
  if (flag === "--scenario") {
    const scenario = program.scenarios.find((s) => s.name === name);
    if (!scenario) {
      console.error(`no scenario named "${name}"`);
      return 1;
    }
    console.log(JSON.stringify(runScenario(program, scenario), null, 2));
  } else {
    console.log(JSON.stringify(runAll(program), null, 2));
  }
  return 0;
}
