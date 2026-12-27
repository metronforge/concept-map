import { readFileSync } from "node:fs";
import * as fc from "fast-check";
import { expect, test } from "vitest";
import type { FileAst, Span } from "../../src/dsl/ast.js";
import { parse } from "../../src/dsl/parser.js";
import { lex } from "../../src/dsl/parser/tokens.js";
import { print } from "../../src/dsl/print/index.js";
import { loadProgram } from "../../src/dsl/program.js";
import { edits, relayout, sourceText } from "./arbitrary-source.js";

const runs = { numRuns: 200 };

/** Everything `compile` prints except the positions, which move with the lines. */
function tree(value: unknown): string {
  return JSON.stringify(
    value,
    (key, item) => (key === "span" ? undefined : item),
    1,
  );
}

const comments = (source: string) => lex(source).comments.map((c) => c.image);

test("formatting twice changes nothing more", () => {
  fc.assert(
    fc.property(sourceText, (source) => {
      const once = print(parse(source));
      expect(print(parse(once))).toBe(once);
    }),
    runs,
  );
});

test("formatting keeps the syntax tree, with the text of every expression", () => {
  fc.assert(
    fc.property(sourceText, (source) => {
      const ast = parse(source);
      expect(tree(parse(print(ast)))).toBe(tree(ast));
    }),
    runs,
  );
});

test("formatting keeps every comment and their order", () => {
  fc.assert(
    fc.property(sourceText, (source) => {
      expect(comments(print(parse(source)))).toEqual(comments(source));
    }),
    runs,
  );
});

const programs = [
  "examples/dsl/corpus/auto-waiting.cmp",
  "examples/dsl/corpus/kitchen.cmp",
  "examples/dsl/corpus/login-form.cmp",
  "examples/dsl/corpus/thermometer.cmp",
];

test.each(programs)("compile prints the same for %s in any layout", (path) => {
  const original = readFileSync(path, "utf8");
  const compiled = (text: string) =>
    tree(
      loadProgram(path, (file) =>
        file === path ? text : readFileSync(file, "utf8"),
      ),
    );
  const expected = compiled(original);
  fc.assert(
    fc.property(edits, (changes) => {
      const source = relayout(original, changes);
      expect(compiled(source)).toBe(expected);
      expect(compiled(print(parse(source)))).toBe(expected);
    }),
    { numRuns: 25 },
  );
});

const grouped = [
  "uses",
  "values",
  "defines",
  "rules",
  "instances",
  "places",
  "looks",
  "arrows",
  "icons",
] as const;

/** For each declaration that follows one of its own kind: is there a blank line? */
function blanks(source: string, ast: FileAst) {
  const lines = source.split(/\r\n|\n|\r/);
  const all = Object.entries(ast)
    .flatMap(([kind, list]) =>
      Array.isArray(list)
        ? list.map(({ span }: { span: Span }) => ({ kind, span }))
        : [],
    )
    .sort((a, b) => a.span.line - b.span.line || a.span.column - b.span.column);
  return all.map(({ kind, span }, i) => {
    const above = lines[span.line - 2] ?? "";
    return {
      follows:
        kind === all[i - 1]?.kind && grouped.some((name) => name === kind),
      blank: above.trim() === "" && lines[span.line - 1] !== undefined,
      comment: above.startsWith("//"),
      ownLine: lines[span.line - 1]!.slice(0, span.column - 1).trim() === "",
    };
  });
}

test("a blank line stays between declarations of one kind, and none appears", () => {
  let kept = 0;
  let together = 0;
  fc.assert(
    fc.property(sourceText, (source) => {
      const ast = parse(source);
      const formatted = print(ast);
      expect(formatted).not.toMatch(/\n\n\n/);
      const before = blanks(source, ast);
      const after = blanks(formatted, parse(formatted));
      expect(after.length).toBe(before.length);
      after.forEach((now, i) => {
        // A comment starts a new group and has the blank line above it.
        if (!now.follows || now.comment) return;
        const wanted = before[i]!.blank && before[i]!.ownLine;
        expect(now.blank, formatted).toBe(wanted);
        if (wanted) kept++;
        else together++;
      });
    }),
    runs,
  );
  // The random programs really contain both cases.
  expect(kept).toBeGreaterThan(10);
  expect(together).toBeGreaterThan(10);
});

/** The `and` and `or` tokens outside parentheses and braces, per output line. */
function lineOperators(source: string): Map<number, number> {
  const found = new Map<number, number>();
  const blocks: string[] = [];
  const { tokens } = lex(source);
  let depth = 0;
  tokens.forEach((token, i) => {
    // A brace that ends its line opens a block, not a set.
    const block =
      token.image === "{" && tokens[i + 1]?.startLine !== token.startLine;
    if (token.image === "(" || token.image === "{") {
      blocks.push(block ? "block" : "group");
      if (!block) depth++;
    } else if (token.image === ")" || token.image === "}") {
      if (blocks.pop() === "group") depth--;
    } else if (["and", "or"].includes(token.kind) && depth === 0)
      found.set(token.startLine, (found.get(token.startLine) ?? 0) + 1);
  });
  return found;
}

test("a line over 100 characters has no and/or left to break at", () => {
  let broken = 0;
  let commented = 0;
  let long = 0;
  fc.assert(
    fc.property(sourceText, (source) => {
      const formatted = print(parse(source));
      const operators = lineOperators(formatted);
      const inline = new Map(
        lex(formatted).comments.map((c) => [c.startLine, c.startColumn]),
      );
      const lines = formatted.split("\n");
      lines.forEach((line, i) => {
        const comment = inline.get(i + 1);
        const code = line.slice(0, comment && comment - 1).trimEnd();
        const starts = /^ *(and|or) /.test(code);
        if (starts) broken++;
        if (starts && comment) commented++;
        // Only these lines hold a condition that may be broken.
        if (/^ *(step|effect|\w+:|[\w.]+ (:=|=) )/.test(code)) return;
        if ([...code].length <= 100) return;
        long++;
        expect(operators.get(i + 1) ?? 0, line).toBeLessThanOrEqual(
          starts ? 1 : 0,
        );
      });
    }),
    runs,
  );
  expect(broken).toBeGreaterThan(100);
  expect(commented).toBeGreaterThan(10);
  expect(long).toBeGreaterThan(10);
});
