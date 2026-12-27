import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { loadProgram, runAll, toSourceMap } from "../../src/dsl/index.js";
import { Icons } from "../../src/schema/kinds.js";

const library = "examples/icons/browser-api.cmp";
const example = "examples/icons/sign-in.cmp";

test("validates the complete browser and API icon file", () => {
  const icons = loadProgram(library, (file) =>
    readFileSync(file, "utf8"),
  ).icons!;
  expect(icons.map(({ id }) => id)).toEqual([
    "tab",
    "field",
    "button",
    "click",
    "api",
    "request",
    "response",
    "error",
    "token",
    "cookie",
    "user",
    "test",
    "check",
    "wait",
    "retry",
  ]);
  expect(
    Icons.parse(
      Object.fromEntries(icons.map(({ id, path }) => [id, { path }])),
    ),
  ).toBeDefined();
});

test("copies just the used icon paths into the JSON map", () => {
  const program = loadProgram(example, (file) => readFileSync(file, "utf8"));
  const map = toSourceMap(program, runAll(program));
  const used = Object.keys(map.icons ?? {}).sort();
  expect(used).toEqual(["api", "tab", "test", "token"]);
  expect(map.icons).toEqual(
    Object.fromEntries(
      program
        .icons!.filter(({ id }) => used.includes(id))
        .map(({ id, path }) => [id, { path }]),
    ),
  );
});
