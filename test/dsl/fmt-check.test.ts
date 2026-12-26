import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "vitest";

function check(files: Record<string, string>) {
  const cwd = mkdtempSync(join(tmpdir(), "cmap-fmt-"));
  try {
    for (const [file, source] of Object.entries(files))
      writeFileSync(join(cwd, file), source);
    return spawnSync(
      process.execPath,
      [resolve("dist/dsl/cli.js"), "fmt", "--check", ...Object.keys(files)],
      { cwd, encoding: "utf8" },
    );
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

test("fmt --check names the first line that differs and prints its corrective command once", () => {
  const { status, stdout, stderr } = check({
    "first.cmp": "op  go()\n",
    "good.cmp": "op go()\n",
    "later.cmp": "a: A\nb: B\n\n\nc:C\n",
    "indent.cmp": "entity A {\n  x: number\n y: number\n}\n",
    // Only the end differs.
    "no-newline.cmp": "a: A\nb: B",
    "blank-end.cmp": "a: A\nb: B\n\n",
    // A blank line is missing: the line below it is the first to differ.
    "missing.cmp": "op go()\nop come()\n",
    // The formatter writes LF, so every line of a CRLF file differs.
    "crlf.cmp": "a: A\r\nb: B\r\n",
    "mixed.cmp": "a: A\nb: B\r\n",
  });
  expect(status).toBe(1);
  expect(stdout.split("\n")).toEqual([
    "first.cmp:1",
    "later.cmp:4",
    "indent.cmp:3",
    "no-newline.cmp:2",
    "blank-end.cmp:3",
    "missing.cmp:2",
    "crlf.cmp:1",
    "mixed.cmp:2",
    "",
  ]);
  expect(stderr).toBe('run "concept-map fmt" with these files.\n');
});

test("fmt --check says nothing about formatted files", () => {
  const { status, stdout, stderr } = check({ "good.cmp": "op go()\n" });
  expect([status, stdout, stderr]).toEqual([0, "", ""]);
});
