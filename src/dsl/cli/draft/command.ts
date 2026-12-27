import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import type { $ZodType, output } from "zod/v4/core";
import { safeParse } from "zod/mini";
import { draftRules } from "../../../schema/playwright-rules.js";
import { runFile } from "../../../schema/playwright-run.js";
import { makeDraft } from "./process.js";

function read<T extends $ZodType>(
  file: string,
  schema: T,
  kind: string,
): output<T> {
  const source = readFileSync(file, "utf8");
  let input: unknown;
  try {
    input = JSON.parse(source);
  } catch {
    throw new Error(`${file}: invalid JSON`);
  }
  const result = safeParse(schema, input);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue?.path.map(String).join(".") || "(root)";
    throw new Error(`${file}: invalid ${kind} at ${field}`);
  }
  return result.data;
}

export function draft(args: string[]): number | undefined {
  try {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        rules: { type: "string" },
        output: { type: "string", short: "o" },
        force: { type: "boolean" },
      },
    });
    const [input] = positionals;
    if (!input || positionals.length !== 1) return;
    const run = read(input, runFile, "Playwright run (expected version 1)");
    const rules = values.rules
      ? read(values.rules, draftRules, "draft rules")
      : {};
    const source = makeDraft(run, rules);
    if (values.output)
      writeFileSync(values.output, source, { flag: values.force ? "w" : "wx" });
    else process.stdout.write(source);
    return 0;
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    const exists = "code" in error && error.code === "EEXIST";
    console.error(
      exists
        ? "The draft already exists. Use --force to replace it."
        : error.message,
    );
    return 1;
  }
}
