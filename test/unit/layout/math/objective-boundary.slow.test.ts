import { execFileSync } from "node:child_process";
import { expect, test } from "vitest";

interface Module {
  source: string;
  dependencies: { resolved: string }[];
}

test("affine objective verification has no producer in its dependency closure", () => {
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
  const dependencies = new Map(
    modules.map((module) => [module.source, module.dependencies]),
  );
  const pending = ["src/layout/math/objective-verifier.ts"];
  const seen = new Set(pending);
  while (pending.length) {
    const source = pending.pop()!;
    expect(dependencies.has(source), source).toBe(true);
    for (const { resolved } of dependencies.get(source)!) {
      expect(
        resolved === "src/layout/relations/rational.ts" ||
          (resolved.startsWith("src/layout/math/") &&
            !resolved.includes("/affine-")),
        `${source} imports ${resolved}`,
      ).toBe(true);
      if (!seen.has(resolved)) {
        seen.add(resolved);
        pending.push(resolved);
      }
    }
  }
});
