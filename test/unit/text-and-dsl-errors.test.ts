import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { DslSyntaxError, parse, runAll } from "../../src/dsl/index.js";
import { Machine } from "../../src/dsl/interpreter/evaluation.js";
import { programFromSource } from "../../src/dsl/program.js";
import { renderSvg, ResolvedMapSchema } from "../../src/index.js";
import { escapeHtml, renderInline } from "../../src/render/inline.js";

const firstOverflow = BigInt(Number.MAX_VALUE) + (1n << 970n);

test.each([
  ["define scale() = ", "", 18],
  ["value Limit = number 1..", "", 25],
  ['scenario "Run" { repeat ', " {} }", 25],
])("reports the overflow position after %s", (before, after, column) => {
  const source = "\n" + before + firstOverflow + after;
  expect(() => parse(source, "large.cmp")).toThrow(DslSyntaxError);
  expect(() => parse(source, "large.cmp")).toThrow(
    "large.cmp:2:" + column + ": number is too large",
  );
});

test("accepts the largest integer decimal that rounds to a finite number", () => {
  const finite = firstOverflow - 1n;
  expect(parse("define scale() = " + finite).defines[0]?.body).toMatchObject({
    kind: "number",
    value: Number.MAX_VALUE,
  });
});

const recursion = "define f() = f()\n";
const modes = [[], ["--coverage"], ["--all-orders"]];

function checkModes(source: string, expected: string): void {
  const root = mkdtempSync(join(tmpdir(), "cmap-recursive-"));
  try {
    writeFileSync(join(root, "recursive.cmp"), source);
    const cli = join(process.cwd(), "dist/dsl/cli.js");
    for (const flags of modes) {
      const result = spawnSync(
        process.execPath,
        [cli, "check", ...flags, "recursive.cmp"],
        {
          cwd: root,
          encoding: "utf8",
          timeout: 4000,
        },
      );
      expect(result.status, result.stderr).toBe(1);
      expect(result.stderr, flags.join(" ")).toBe("");
      expect(result.stdout).toContain("FAIL  recursive.cmp:" + expected);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test.each([
  [
    recursion + 'scenario "Run" { end "Done" { f() } }',
    '2:1: scenario "Run": definition "f" calls itself too deeply',
  ],
  [
    'define f() = g()\ndefine g() = f()\nscenario "Run" { end "Done" { f() } }',
    '3:1: scenario "Run": definition "f" calls itself too deeply',
  ],
  [
    recursion +
      'op go() { requires f() }\nscenario "Run" {\n  step "Go": go()\n  end "Done" { true }\n}',
    '4:3: scenario "Run", step "Go": definition "f" calls itself too deeply',
  ],
  [
    recursion +
      'op go() { outcome yes when f() }\nscenario "Run" {\n  step "Go": go()\n  end "Done" { true }\n}',
    '4:3: scenario "Run", step "Go": definition "f" calls itself too deeply',
  ],
  [
    recursion + 'rule safe = f()\nscenario "Run" { end "Done" { true } }',
    '3:1: scenario "Run": rule safe at the start: definition "f" calls itself too deeply, declared at recursive.cmp:2:1',
  ],
])("reports a bounded evaluation fault for %s", checkModes);

test("terminating recursion works for successive scenarios", () => {
  const program = programFromSource(
    "define c(n: number) = n <= 0 or c(n - 1)\n" +
      'scenario "First" { end "Done" { c(63) } }\n' +
      'scenario "Second" { end "Done" { c(63) } }',
  );
  expect(runAll(program).map((trace) => trace.end)).toEqual(["Done", "Done"]);
});

test("a definition fault releases the depth budget for the next evaluation", () => {
  const machine = new Machine(
    programFromSource(recursion + "define safe() = true"),
  );
  const invoke = (name: string) =>
    machine.evaluate(
      { kind: "call", callee: name, args: [], text: name + "()" },
      new Map(),
    );
  expect(() => invoke("f")).toThrow('definition "f" calls itself too deeply');
  expect(invoke("safe")).toBe(true);
});

test("shared escaping replaces XML-invalid code points and keeps valid Unicode", () => {
  const illegal = [
    ...Array.from({ length: 32 }, (_, code) => code).filter(
      (code) => code !== 9 && code !== 10 && code !== 13,
    ),
    0xfffe,
    0xffff,
    0xd800,
    0xdfff,
  ]
    .map((code) => String.fromCharCode(code))
    .join("|");
  const expected = illegal
    .split("|")
    .map(() => "�")
    .join("|");
  expect(escapeHtml(illegal + '\t\n\r😀<>&"')).toBe(
    expected + "\t\n\r😀&lt;&gt;&amp;&quot;",
  );
  expect(renderInline("😀 *😀* `😀` " + illegal)).toBe(
    "😀 <em>😀</em> <code>😀</code> " + expected,
  );
});

test("inline marks and backslashes keep whole emojis and replace each lone surrogate", () => {
  expect(renderInline("😀 **😀** *😀* `😀` \\😀 \uD800/\uDC00")).toBe(
    "😀 <strong>😀</strong> <em>😀</em> <code>😀</code> \\😀 �/�",
  );
});

test("SVG uses the shared escaping for label text and attributes", () => {
  const drawing = ResolvedMapSchema.parse({
    format: 3,
    id: "map",
    title: "Title\uFFFE",
    layers: { main: { label: "Main" } },
    nodes: {
      a: {
        label: "A\u0000😀 **😀** *😀* `😀` \\😀 \uD800/\uDC00",
        layer: "main",
        box: [10, 10, 300, 30],
      },
    },
    scenarios: [
      {
        id: "run",
        label: "Run",
        steps: [{ id: "show", title: "Show", text: "", show: ["a"] }],
      },
    ],
    viewBox: [320, 50],
  });
  const svg = renderSvg(drawing);
  expect(svg).toContain('aria-label="Title�"');
  // SVG labels are plain text, so the marks are literal.
  expect(svg).toContain(">A�😀 **😀** *😀* `😀` \\😀 �/�</text>");
});
