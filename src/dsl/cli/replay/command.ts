import { writeFileSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { replayLinks } from "../../../schema/playwright-links.js";
import { runFile } from "../../../schema/playwright-run.js";
import { readJson } from "../draft/read-json.js";
import { loadProgram } from "../read.js";
import { makeReplay } from "./replay.js";

function options(args: string[]) {
  try {
    return parseArgs({
      args,
      allowPositionals: true,
      options: {
        rules: { type: "string" },
        scenario: { type: "string" },
        output: { type: "string", short: "o" },
        force: { type: "boolean" },
      },
    });
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    console.error(`Usage error: ${error.message}`);
  }
}

function protectInputs(
  output: string | undefined,
  inputs: (string | undefined)[],
) {
  if (
    output &&
    inputs.some((file) => file && resolve(file) === resolve(output))
  )
    throw new Error("the replay output must be separate from its inputs");
}

export function replay(args: string[]): number | undefined {
  const parsed = options(args);
  if (!parsed) return 2;
  const { positionals, values } = parsed;
  if (positionals.length !== 2) return;
  const [process, input] = positionals as [string, string];
  try {
    const output = values.output;
    protectInputs(output, [process, input, values.rules]);
    const use = relative(dirname(resolve(output ?? process)), resolve(process))
      .split(sep)
      .join("/");
    const run = readJson(input, runFile, "Playwright run (expected version 1)");
    const rules = values.rules
      ? readJson(values.rules, replayLinks, "replay links")
      : {};
    const result = makeReplay(
      loadProgram(process),
      run,
      rules,
      use,
      values.scenario,
    );
    if (output && result.source)
      writeFileSync(output, result.source, { flag: values.force ? "w" : "wx" });
    for (const line of result.report) console.log(line);
    return result.ok ? 0 : 1;
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    const exists = "code" in error && error.code === "EEXIST";
    console.error(
      `FAIL  ${exists ? "The replay output already exists. Use --force to replace it." : error.message}`,
    );
    return 1;
  }
}
