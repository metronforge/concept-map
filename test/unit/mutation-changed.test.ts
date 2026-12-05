import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { spawnSync } from "node:child_process";
import { selectCriticalFiles } from "../../scripts/mutation-changed.mjs";

const critical = [
  "src/layout/stages/check.ts",
  "src/layout/stages/nested/check.ts",
  "src/layout/relations/solve.ts",
  "src/layout/routing-defects.ts",
  "src/layout/inspect-routes.ts",
  "src/schema/references.ts",
  "src/render/url.ts",
];

describe("changed mutation files", () => {
  it("selects only tracked critical TypeScript files, once, in stable order", () => {
    expect(
      selectCriticalFiles(
        [...critical, "README.md", critical[0], "src/layout/stages/deleted.ts"],
        [...critical, "README.md"],
      ),
    ).toEqual([...critical].sort());
  });

  it("rejects neighbouring paths and each independently missing path component", () => {
    const excluded = [
      "src/layout/stages/check.js",
      "src/layout/stages-extra/check.ts",
      "test/layout/stages/check.ts",
      "src/layout/relations-extra/solve.ts",
      "src/layout/routing-defects.test.ts",
      "src/layout/inspect-routes.test.ts",
      "src/schema/references.test.ts",
      "src/render/url.test.ts",
      "src/model/url.ts",
    ];
    expect(selectCriticalFiles(excluded, excluded)).toEqual([]);
    for (const path of critical) {
      expect(selectCriticalFiles([path], [path])).toEqual([path]);
      expect(selectCriticalFiles([path], [])).toEqual([]);
    }
  });

  it("preserves exactly the changed and tracked critical inputs under generated subsets", () => {
    fc.assert(
      fc.property(
        fc.subarray(critical),
        fc.subarray(critical),
        fc.array(fc.constantFrom("README.md", "src/model/state.ts")),
        (changed, tracked, unrelated) => {
          const selected = selectCriticalFiles(
            [...changed, ...unrelated],
            tracked,
          );
          for (const path of critical) {
            expect(selected.includes(path)).toBe(
              changed.includes(path) && tracked.includes(path),
            );
          }
          expect(selected).toEqual([...new Set(selected)].sort());
        },
      ),
    );
  });
});

describe("changed mutation CLI", () => {
  it("validates dispatch input against tracked paths without executing it", () => {
    const run = (input: string) =>
      spawnSync(
        process.execPath,
        ["scripts/mutation-changed.mjs", "files", input],
        { encoding: "utf8" },
      );
    expect(run("src/render/url.ts, src/schema/references.ts").stdout).toBe(
      '["src/render/url.ts","src/schema/references.ts"]\n',
    );
    fc.assert(
      fc.property(
        fc.constantFrom(
          "README.md",
          "src/render/*.ts",
          "src/layout/stages/deleted.ts",
          "$(exit 0)",
          "../src/render/url.ts",
        ),
        (path) => {
          const result = run(path);
          expect(result.status).not.toBe(0);
          expect(result.stdout).toBe("");
          expect(result.stderr).toContain("tracked critical TypeScript files");
        },
      ),
      { numRuns: 10 },
    );
  });

  it("skips an empty git diff", () => {
    const result = spawnSync(
      process.execPath,
      ["scripts/mutation-changed.mjs", "diff", "HEAD...HEAD"],
      { encoding: "utf8" },
    );
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toBe("[]\n");
  });

  it("passes exact selected files to incremental Stryker with both suites and string mutants", () => {
    const result = spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        'import config from "./scripts/mutation-changed.config.mjs"; console.log(JSON.stringify(config))',
      ],
      {
        encoding: "utf8",
        env: { ...process.env, MUTATION_FILES: '["src/render/url.ts"]' },
      },
    );
    expect(result.status, result.stderr).toBe(0);
    const config = JSON.parse(result.stdout);
    expect(config.mutate).toEqual(["src/render/url.ts"]);
    expect(config.vitest.configFile).toBe("vitest.all.config.ts");
    expect(config.mutator).toBeUndefined();
    expect(config.incremental).toBe(true);
    expect(config.incrementalFile).toBe(".cache/mutation/incremental.json");
    expect(config.thresholds.break).toBe(0);
    expect(config.jsonReporter.fileName).toBe("reports/mutation/mutation.json");
    expect(config.htmlReporter.fileName).toBe("reports/mutation/mutation.html");
  });
});
