import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";

const corpus = "examples/dsl/corpus";
const coverage = (...args: string[]) =>
  spawnSync(
    process.execPath,
    ["dist/dsl/cli.js", "check", "--coverage", ...args],
    {
      encoding: "utf8",
    },
  );

test("coverage lists each unseen declaration and groups imported ones apart", () => {
  const directory = mkdtempSync(join(tmpdir(), "cmap-coverage-"));
  try {
    const main = join(directory, "main.cmp");
    const library = join(directory, "library.cmp");
    writeFileSync(
      library,
      `value Color = red | blue
op idle()
`,
    );
    writeFileSync(
      main,
      `use "./library.cmp"
value Signal = blue | green
entity Lamp {
  color: Color = red
  signal: Signal = blue
  signals: set of Signal
}
lamp: Lamp
op record(l: Lamp) {
  outcome on when l.color == red { effect l.signals := {green} }
  outcome off when l.color == blue
}
op never()
scenario "Reading" {
  step "Record": record(lamp) outcome on
  end "Lit" { lamp.color == red }
  end "Unlit" { lamp.color == blue }
}
`,
    );
    const result = coverage(main, "--json");
    expect(result.status, result.stdout + result.stderr).toBe(0);
    expect(JSON.parse(result.stdout)).toEqual([
      {
        file: main,
        groups: [
          {
            file: main,
            imported: false,
            operations: ["never"],
            outcomes: [{ operation: "record", outcome: "off" }],
            conditions: [],
            ends: [{ scenario: "Reading", end: "Unlit" }],
            enumValues: [],
          },
          {
            file: library,
            imported: true,
            operations: ["idle"],
            outcomes: [],
            conditions: [],
            ends: [],
            enumValues: [{ type: "Color", value: "blue" }],
          },
        ],
      },
    ]);
    const plain = coverage(main);
    expect(plain.stdout).toContain("unused operation never");
    expect(plain.stdout).toContain(`imported ${library}`);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("all corpus reports preserve input order and are deterministic", () => {
  const files = readdirSync(corpus)
    .filter((name) => name.endsWith(".cmp"))
    .sort()
    .map((name) => join(corpus, name));
  expect(files).toHaveLength(4);
  const result = coverage("--json", ...files);
  expect(result.status, result.stderr).toBe(0);
  expect(
    JSON.parse(result.stdout).map(({ file }: { file: string }) => file),
  ).toEqual(files);
  expect(coverage("--json", ...files).stdout).toBe(result.stdout);
});

test("coverage keeps real scenario failures at exit one", () => {
  const result = coverage("--json", "test/dsl/negative/forgot-to-shake.cmp");
  expect(result.status).toBe(1);
  expect(JSON.parse(result.stdout)[0].error).toMatch(/ready\(t\)/);
});
