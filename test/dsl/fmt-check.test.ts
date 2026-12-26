import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "vitest";

test("fmt --check keeps the plain file list and prints its corrective command once", () => {
  const cwd = mkdtempSync(join(tmpdir(), "cmap-fmt-"));
  try {
    writeFileSync(join(cwd, "fmt.cmp"), "op go()");
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [resolve("dist/dsl/cli.js"), "fmt", "--check", "fmt.cmp"],
      { cwd, encoding: "utf8" },
    );
    expect(status).toBe(1);
    expect(stdout).toBe("fmt.cmp\n");
    expect(stderr).toBe('run "concept-map fmt" with these files.\n');
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
