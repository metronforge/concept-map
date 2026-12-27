import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import * as fc from "fast-check";
import { test } from "vitest";
import { toSourceMap } from "../../src/dsl/adapter.js";
import { isDslError } from "../../src/dsl/errors.js";
import { runAll } from "../../src/dsl/interpreter.js";
import { parse } from "../../src/dsl/parser.js";
import { print } from "../../src/dsl/print/index.js";
import { expression } from "../../src/dsl/print/expressions.js";
import type { Expr, FileAst } from "../../src/dsl/ast.js";
import { loadProgram } from "../../src/dsl/program.js";
import { legacyFileAst } from "../dsl/arbitrary.js";
import { parse as reference } from "../dsl/reference/parser.js";
import { lexer } from "../dsl/reference/parser/tokens.js";
import { loadProgram as loadReference } from "../dsl/reference/program.js";

function files(dir: string): string[] {
  return readdirSync(dir)
    .filter((name) => name.endsWith(".cmp"))
    .sort()
    .map((name) => join(dir, name));
}

function outcome<T>(read: () => T) {
  try {
    return { parsed: read() };
  } catch (error) {
    if (!isDslError(error)) throw error;
    return { kind: error.kind, message: error.message, data: error.data };
  }
}

/** Only our own parser remembers where an expression starts, so the place of a
 * type error differs. The trees with all their spans are compared separately. */
function withoutPlace(result: ReturnType<typeof outcome>) {
  if (!("kind" in result) || result.kind !== "model") return result;
  return {
    ...result,
    data: undefined,
    message: result.message.replace(/^.*?:\d+:\d+: /, ""),
  };
}

function legacyDetail(message: string): string {
  return message.replace(
    /(?:; choose another name|: name an entity's property|: add "by <[^>]+>"|; name one with "outcome"|; use interaction or states)$/,
    "",
  );
}

function compare(
  after: ReturnType<typeof outcome>,
  before: ReturnType<typeof outcome>,
  file: string,
) {
  if ("kind" in before && before.kind === "syntax") {
    assert.ok("kind" in after, file);
    assert.equal(after.kind, before.kind, file);
    assert.deepEqual(after.data, before.data, file);
    assert.ok(after.message.startsWith(legacyDetail(before.message)), file);
  } else if ("kind" in before) {
    assert.deepEqual(
      after,
      { ...before, message: legacyDetail(before.message) },
      file,
    );
  } else {
    assert.deepEqual(after, before, file);
  }
}

const read = (file: string) => readFileSync(file, "utf8");

function readLegacyCorpus(file: string): string {
  // The reference predates rules. Keep comparing Kitchen, with its new
  // declaration blanked out so existing source positions also match.
  return file.endsWith("/kitchen.cmp")
    ? read(file).replace(/^rule oneVesselPerBurner = .*$/m, "")
    : read(file);
}

test("the corpus, library and every rejection match the reference at the same position", () => {
  for (const file of [
    ...files("examples/dsl/corpus"),
    ...files("examples/dsl/stdlib"),
  ]) {
    const source = readLegacyCorpus(file);
    assert.deepEqual(parse(source, file), reference(source, file), file);
    const before = loadReference(file, readLegacyCorpus);
    const after = loadProgram(file, readLegacyCorpus);
    assert.equal(JSON.stringify(after), JSON.stringify(before), file);
    assert.deepEqual(runAll(after), runAll(before), file);
    if (after.scenarios.length) {
      assert.equal(
        JSON.stringify(toSourceMap(after, runAll(after))),
        JSON.stringify(toSourceMap(before, runAll(before))),
        file,
      );
    }
  }

  const checked = files("test/dsl/negative");
  for (const file of checked) {
    const before = outcome(() => {
      const program = loadReference(file, readLegacyCorpus);
      return toSourceMap(program, runAll(program));
    });
    const after = outcome(() => {
      const program = loadProgram(file, readLegacyCorpus);
      return toSourceMap(program, runAll(program));
    });
    assert.ok("kind" in before, file);
    compare(withoutPlace(after), withoutPlace(before), file);
    const source = readLegacyCorpus(file);
    compare(
      outcome(() => parse(source, file)),
      outcome(() => reference(source, file)),
      file,
    );
  }
});

/** The reference cuts an expression's text out of the source, with its line
 * breaks and sometimes half a pair of parentheses. Ours is what `fmt` prints. */
function withPrintedText(ast: FileAst): FileAst {
  const visit = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(visit);
    if (typeof value !== "object" || value === null) return value;
    const copy = Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, visit(item)]),
    );
    return "text" in value && "kind" in value
      ? { ...copy, text: expression(value as Expr) }
      : copy;
  };
  return visit(ast) as FileAst;
}

function mutate(
  source: string,
  seed: number,
  kind: "remove" | "double" | "swap" | "cut",
): string {
  const tokens = lexer.tokenize(source).tokens;
  const index = seed % tokens.length;
  const token = tokens[index]!;
  const end = (token.endOffset ?? token.startOffset) + 1;
  const next = tokens[index + 1];
  if (kind === "swap" && next)
    return (
      source.slice(0, token.startOffset) +
      next.image +
      source.slice(end, next.startOffset) +
      token.image +
      source.slice((next.endOffset ?? next.startOffset) + 1)
    );
  const replacement =
    kind === "double"
      ? token.image + " " + token.image
      : kind === "cut"
        ? token.image.slice(0, -1)
        : "";
  return (
    source.slice(0, token.startOffset) +
    " " +
    replacement +
    " " +
    source.slice(end)
  );
}

test("matches 6250 printed programs and single-token changes", () => {
  fc.assert(
    fc.property(legacyFileAst, fc.nat(), (ast, seed) => {
      const text = print(ast);
      assert.deepEqual(parse(text), withPrintedText(reference(text)));
      for (const kind of ["remove", "double", "swap", "cut"] as const) {
        const edited = mutate(text, seed, kind);
        compare(
          outcome(() => parse(edited)),
          outcome(() => withPrintedText(reference(edited))),
          kind + ":\n" + edited,
        );
      }
    }),
    { numRuns: 1250, seed: 524 },
  );
});
