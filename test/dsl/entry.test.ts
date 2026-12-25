import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { build } from "rolldown";
import {
  DslSyntaxError,
  isDslError,
  loadProgram,
} from "../../src/dsl/index.js";

test("loads normalized imports once and runs only the main file's scenarios", () => {
  const files = new Map([
    ["/main.cmp", 'use "lib/model.cmp"\nuse "./lib/../lib/model.cmp"\n'],
    [
      "/lib/model.cmp",
      'use "../main.cmp"\nentity Model {}\nscenario "Private" {}\n',
    ],
  ]);
  const reads: string[] = [];
  const program = loadProgram("/main.cmp", (path) => {
    reads.push(path);
    const text = files.get(path);
    if (text === undefined) throw new Error(path);
    return text;
  });
  expect(reads).toEqual(["/main.cmp", "/lib/model.cmp"]);
  expect(program.entities.map((entity) => entity.name)).toEqual(["Model"]);
  expect(program.scenarios).toEqual([]);
});

test("the bundled browser entry loads a scenario without Node globals", async () => {
  const result = await build({
    input: "dist/dsl/index.js",
    platform: "browser",
    output: { format: "iife", name: "dsl", codeSplitting: false },
    write: false,
  });
  expect(result.output).toHaveLength(1);
  const [bundle] = result.output;
  if (bundle.type !== "chunk") throw new Error("Missing browser bundle");
  expect(bundle.imports).toEqual([]);
  const sandbox = { structuredClone };
  const browser = runInNewContext(
    bundle.code + "\ndsl",
    sandbox,
  ) as typeof import("../../src/dsl/index.js");
  const program = browser.loadProgram(
    "examples/dsl/corpus/login-form.cmp",
    (path) => readFileSync(path, "utf8"),
  );
  expect(browser.runAll(program)[0]?.end).toBe("Signed in");
  let error: unknown;
  try {
    browser.parse("#");
  } catch (caught) {
    error = caught;
  }
  expect(error).not.toBeInstanceOf(DslSyntaxError);
  expect(isDslError(error)).toBe(true);
  expect(isDslError(new Error("other"))).toBe(false);
});
