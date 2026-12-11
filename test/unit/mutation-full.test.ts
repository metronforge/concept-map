import { afterEach, describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const roots: string[] = [];
afterEach(() =>
  roots
    .splice(0)
    .forEach((root) => rmSync(root, { recursive: true, force: true })),
);

function run(homeName: string, exitCode: number) {
  const root = mkdtempSync(join(tmpdir(), "mutation-full-"));
  roots.push(root);
  const home = join(root, homeName);
  const bin = join(root, "bin");
  mkdirSync(home);
  mkdirSync(bin);
  writeFileSync(
    join(bin, "npm"),
    '#!/bin/sh\nprintf \'%s\\n\' "$*" > "$HOME/build.txt"\n',
    { mode: 0o755 },
  );
  writeFileSync(
    join(bin, "npx"),
    `#!${process.execPath}
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const args = process.argv.slice(2);
writeFileSync(process.env.HOME + '/args.json', JSON.stringify(args));
const { default: config } = await import(pathToFileURL(resolve(args[3])));
writeFileSync(process.env.HOME + '/config.json', JSON.stringify(config));
mkdirSync(dirname(config.jsonReporter.fileName), { recursive: true });
writeFileSync(config.jsonReporter.fileName, JSON.stringify({ files: {
  'src/render/url.ts': { mutants: [{ status: 'Killed' }, { status: 'RuntimeError' }] }
} }));
process.exit(Number(process.env.FAKE_EXIT));
`,
    { mode: 0o755 },
  );
  const result = spawnSync("bash", [resolve("scripts/mutation-full.sh")], {
    cwd: tmpdir(),
    encoding: "utf8",
    env: {
      ...process.env,
      HOME: home,
      PATH: `${bin}:${process.env.PATH}`,
      FAKE_EXIT: String(exitCode),
    },
  });
  return { result, home };
}

describe("laptop mutation run", () => {
  it("runs every critical path and prints counts with output outside the checkout", () => {
    fc.assert(
      fc.property(
        fc.constantFrom("plain", "space name", "quote'home", "dollar$home"),
        (name) => {
          const { result, home } = run(name, 0);
          expect(result.status, result.stderr).toBe(0);
          expect(readFileSync(join(home, "build.txt"), "utf8")).toBe(
            "run build\n",
          );
          expect(
            JSON.parse(readFileSync(join(home, "args.json"), "utf8")).slice(
              0,
              3,
            ),
          ).toEqual(["--no-install", "stryker", "run"]);
          const config = JSON.parse(
            readFileSync(join(home, "config.json"), "utf8"),
          );
          expect(config.mutate).toEqual([
            "src/layout/stages/**/*.ts",
            "src/layout/relations/**/*.ts",
            "src/layout/math/**/*.ts",
            "src/layout/routing-defects.ts",
            "src/layout/inspect-routes.ts",
            "src/schema/references.ts",
            "src/render/url.ts",
          ]);
          expect(config.vitest.configFile).toBe("vitest.all.config.ts");
          expect(config.mutator).toBeUndefined();
          expect(config.incremental).toBe(true);
          expect(config.incrementalFile).toBe(
            join(home, ".cache/concept-map-mutation/incremental.json"),
          );
          expect(config.jsonReporter.fileName).toBe(
            join(home, ".cache/concept-map-mutation/mutation.json"),
          );
          expect(config.htmlReporter.fileName).toBe(
            join(home, ".cache/concept-map-mutation/mutation.html"),
          );
          expect(result.stdout).toContain(
            "| src/render/url.ts | 2 | 1 | 0 | 0 | 0 | 1 | 0 | 0 |",
          );
        },
      ),
      { numRuns: 8 },
    );
  });

  it("returns Stryker failures without presenting an incomplete report as a summary", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 125 }), (code) => {
        const { result } = run("home", code);
        expect(result.status).toBe(code);
        expect(result.stdout).not.toContain("| File |");
      }),
      { numRuns: 5 },
    );
  });
});
