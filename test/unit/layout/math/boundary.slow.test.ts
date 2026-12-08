import { execFileSync } from "node:child_process";
import { expect, test } from "vitest";

interface Module {
  source: string;
  dependencies: { resolved: string }[];
}

const foundation = "src/layout/math/";
const rational = "src/layout/relations/rational.ts";

test("foundation imports only neutral arithmetic and has no production consumers", () => {
  const graph = execFileSync(
    process.execPath,
    [
      "node_modules/dependency-cruiser/bin/dependency-cruiser.mjs",
      "src",
      "--config",
      ".dependency-cruiser.cjs",
      "--output-type",
      "json",
    ],
    { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 },
  );
  const { modules } = JSON.parse(graph) as { modules: Module[] };
  expect(modules.some(({ source }) => source.startsWith(foundation))).toBe(
    true,
  );
  expect(
    modules.find(({ source }) => source === rational)?.dependencies,
  ).toEqual([]);
  for (const { source, dependencies } of modules) {
    for (const { resolved } of dependencies) {
      if (source.startsWith(foundation))
        expect(
          resolved.startsWith(foundation) || resolved === rational,
          `${source} imports ${resolved}`,
        ).toBe(true);
      else
        expect(
          resolved.startsWith(foundation),
          `${source} imports new foundation code`,
        ).toBe(false);
    }
  }
});
