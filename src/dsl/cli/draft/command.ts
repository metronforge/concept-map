import { statSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { readJson } from "./read-json.js";
import { draftRules } from "../../../schema/playwright-rules.js";
import { runFile } from "../../../schema/playwright-run.js";
import { draftFolder } from "./folder.js";
import { makeDraft } from "./process.js";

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
    const read = (file: string) =>
      readJson(file, runFile, "Playwright run (expected version 1)");
    const rules = () =>
      values.rules ? readJson(values.rules, draftRules, "draft rules") : {};
    if (statSync(input, { throwIfNoEntry: false })?.isDirectory()) {
      if (!values.output)
        throw new Error("A folder needs an output folder. Add -o FOLDER.");
      return draftFolder(input, values.output, rules(), read, values.force);
    }
    const source = makeDraft(read(input), rules());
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
