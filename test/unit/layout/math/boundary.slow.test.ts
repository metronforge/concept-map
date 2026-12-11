import { execFileSync } from "node:child_process";
import { expect, test } from "vitest";

interface Module {
  source: string;
  dependencies: {
    resolved: string;
    dynamic: boolean;
    dependencyTypes: string[];
  }[];
}

const foundation = "src/layout/math/";
const rational = "src/layout/math/rational.ts";
const finishSketch = "src/layout/finish-sketch.ts";
const sketchRequest = "src/layout/finish-sketch-request.ts";
const sameRankRequest = "src/layout/rank-request.ts";
const freeRankAuthority = "src/layout/free-rank-authority.ts";
const sourceExclusion = "src/layout/source-exclusion.ts";
const statedRequest = "src/layout/place-stated-request.ts";
const statedStage = "src/layout/place-relations.ts";
const statedFallback = "src/layout/stated-fallback.ts";
const composed = "src/layout/place-composed-hints.ts";

/** Optional stages load on demand; each has one audited entry. */
const entries = new Map<string, (source: string, dynamic: boolean) => boolean>([
  [sameRankRequest, (s, d) => s === "src/layout/place-other-hints.ts" && d],
  [freeRankAuthority, (s, d) => s === "src/layout/place-free.ts" && !d],
  [sketchRequest, (s, d) => s === "src/layout/layout.ts" && d],
  [finishSketch, (s, d) => s === sketchRequest && !d],
  [statedRequest, (s, d) => s === composed && d],
  [statedStage, (s, d) => s === statedRequest && !d],
  [composed, (s, d) => s === "src/layout/place-with-hints.ts" && d],
]);

function privatePath(
  source: string,
  { resolved, dynamic, dependencyTypes }: Module["dependencies"][number],
): void {
  const typeOnly = dependencyTypes.includes("type-only");
  const entry = entries.get(resolved);
  if (entry)
    expect(
      entry(source, dynamic) && !typeOnly,
      `${source} imports ${resolved}`,
    ).toBe(true);
  if (resolved === statedFallback)
    expect(
      (source === statedRequest && !dynamic && !typeOnly) ||
        (source === statedStage && typeOnly),
      `${source} imports fallback selection policy`,
    ).toBe(true);
  // The refusal explanation runs only after placement failed (ADR 0034).
  if (resolved === sourceExclusion)
    expect(
      [sameRankRequest, freeRankAuthority, statedStage].includes(source),
      `${source} imports the source exclusion`,
    ).toBe(true);
}

// The exact kernel moved from relations into the foundation. Every layer may
// use it, and its own edges stay as audited.
const kernelEdges = new Map([
  ["integer-hermite.ts", []],
  ["affine-state.ts", ["linear.ts", "rational.ts", "rational-operations.ts"]],
  ["linear.ts", ["rational.ts"]],
  [
    "exact-simplex.ts",
    ["rational.ts", "rational-operations.ts", "simplex-tableau.ts"],
  ],
  ["simplex-tableau.ts", ["rational.ts", "rational-operations.ts"]],
  ["rational-operations.ts", ["rational.ts"]],
  ["rational.ts", []],
  ["placement-state.ts", ["rational.ts", "affine-state.ts"]],
  [
    "placement-solve.ts",
    ["rational.ts", "exact-simplex.ts", "placement-state.ts"],
  ],
  ["placement-grid.ts", ["rational.ts", "placement-state.ts"]],
  ["placement-explanation.ts", ["placement-state.ts", "placement-solve.ts"]],
]);
const namedEdge = (edges: readonly string[] | undefined, target: string) =>
  edges?.some((file) => target === foundation + file) ?? false;
const kernelFile = (path: string) =>
  path.startsWith(foundation) && kernelEdges.has(path.slice(foundation.length));

test("foundation stays neutral and optional stages keep their entries", () => {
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
    for (const dependency of dependencies) privatePath(source, dependency);
    for (const { resolved } of dependencies) {
      if (kernelFile(source))
        expect(
          namedEdge(kernelEdges.get(source.slice(foundation.length)), resolved),
          `${source} imports ${resolved}`,
        ).toBe(true);
      // ADR 0034: every layer may use the one placement component; the
      // component itself imports only itself.
      if (source.startsWith(foundation))
        expect(
          resolved.startsWith(foundation),
          `${source} imports ${resolved}`,
        ).toBe(true);
    }
  }
});
