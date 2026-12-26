// Minimal checks, driven by the corpus and generated syntax trees:
// - each loaded program matches the intermediate representation schema;
// - every scenario in corpus/*.cmp runs to its declared end, and the file
//   becomes a valid concept-map source map;
// - every file in negative/ fails with the error named in its
//   "// expect-error: ..." header;
// - a broken file reports a syntax error with its position.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "vitest";
import { validateReferences } from "../../src/layout/index.js";
import * as fc from "fast-check";
import { DslError, DslSyntaxError } from "../../src/dsl/errors.js";
import { toSourceMap } from "../../src/dsl/adapter.js";
import { runAll } from "../../src/dsl/interpreter.js";
import { parse } from "../../src/dsl/parser.js";
import { lex } from "../../src/dsl/parser/tokens.js";
import { print } from "../../src/dsl/print/index.js";
import { programFromSource } from "../../src/dsl/program.js";
import { loadProgram as load } from "../../src/dsl/index.js";
import { ProgramSchema } from "./program-schema.js";
import { fileAst } from "./arbitrary.js";

const corpus = join("examples", "dsl", "corpus");
const negative = join("test", "dsl", "negative");
const loadProgram = (path: string) =>
  load(path, (file) => readFileSync(file, "utf8"));
const cmpFiles = (dir: string) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(".cmp"))
    .map((f) => join(dir, f));

function structure(ast: ReturnType<typeof parse>): unknown {
  return JSON.parse(
    JSON.stringify(ast, (key, value) =>
      key === "span" || key === "text" ? undefined : value,
    ),
  );
}

test("parsing a printed syntax tree preserves its structure", () => {
  fc.assert(
    fc.property(fileAst, (ast) => {
      assert.deepEqual(structure(parse(print(ast))), structure(ast));
    }),
    { numRuns: 200 },
  );
});

test("printing the parsed output is idempotent", () => {
  fc.assert(
    fc.property(fileAst, (ast) => {
      const printed = print(ast);
      assert.equal(print(parse(printed)), printed);
    }),
    { numRuns: 200 },
  );
});

function comments(source: string): string[] {
  return lex(source).comments.map((c) => c.image);
}

test("the corpus and standard library round-trip with comments and pass fmt --check", () => {
  const files = [
    ...cmpFiles(corpus),
    ...cmpFiles(negative),
    ...cmpFiles(join(negative, "all-orders")),
    ...cmpFiles("examples/dsl/stdlib"),
  ];
  const printable: string[] = [];
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    let ast;
    try {
      ast = parse(source, file);
    } catch (error) {
      // Only the examples of syntax errors have no tree to print.
      const expected = /^\/\/ expect-error: (.+)/.exec(source)?.[1];
      if (
        error instanceof DslSyntaxError &&
        expected &&
        error.message.includes(expected)
      )
        continue;
      throw error;
    }
    const printed = print(ast);
    assert.deepEqual(structure(parse(printed, file)), structure(ast), file);
    assert.deepEqual(comments(printed), comments(source), file);
    printable.push(file);
  }
  execFileSync(
    process.execPath,
    ["dist/dsl/cli.js", "fmt", "--check", ...printable],
    { stdio: "inherit" },
  );
});

for (const file of cmpFiles(corpus)) {
  test(`runs ${file}`, () => {
    const program = loadProgram(file);
    assert.deepEqual(ProgramSchema.parse(program), program);
    assert.ok(
      program.scenarios.length > 0,
      "the file declares at least one scenario",
    );
    const traces = runAll(program);
    for (const trace of traces) {
      assert.ok(trace.steps.length > 0, `"${trace.scenario}" has steps`);
    }
    // The adapter validates against the concept-map source schema itself.
    const map = toSourceMap(program, traces);
    validateReferences(map);
    assert.equal(map.scenarios.length, traces.length);
  });
}

test('auto-waiting gives the second "Hidden, retry" step a repeat badge', () => {
  const program = loadProgram(join(corpus, "auto-waiting.cmp"));
  const map = toSourceMap(program, runAll(program));
  const scenario = map.scenarios.find(
    (s) => s.label === "Element never becomes visible",
  );
  assert.ok(scenario);
  const [first, retry] = scenario.steps.filter(
    (step) => step.title === "Hidden, retry",
  );
  assert.ok(first && retry);
  assert.deepEqual(retry.edges, first.edges);
  assert.deepEqual(scenario.repeatBadges, [
    { edge: first.edges[0], step: retry.id },
  ]);
});

for (const file of cmpFiles(negative)) {
  test(`rejects ${file}`, () => {
    const header = /^\/\/ expect-error: (.+)$/m.exec(
      readFileSync(file, "utf8"),
    );
    assert.ok(header?.[1], "the file starts with an expect-error header");
    const expected = header[1].trim();
    assert.throws(
      () => {
        const program = loadProgram(file);
        toSourceMap(program, runAll(program));
      },
      (error: unknown) =>
        error instanceof DslError && error.message.includes(expected),
    );
  });
}

test("reports a syntax error with its position", () => {
  assert.throws(
    () =>
      programFromSource(
        "entity A { x: number }\nop f(a: A) { effect a.x := }\n",
        "bad.cmp",
      ),
    (error: unknown) =>
      error instanceof DslSyntaxError && error.message.startsWith("bad.cmp:2:"),
  );
});

test("the template in docs/AUTHORING.md passes check", () => {
  const guide = readFileSync(
    join(process.cwd(), "docs", "AUTHORING.md"),
    "utf8",
  );
  const template = /```cmp\n([\s\S]*?)```/.exec(guide)?.[1];
  assert.ok(template, "the guide has a template block");
  const program = programFromSource(template, "template.cmp");
  assert.deepEqual(ProgramSchema.parse(program), program);
  const traces = runAll(program);
  assert.ok(traces.every((t) => t.end !== undefined));
});
