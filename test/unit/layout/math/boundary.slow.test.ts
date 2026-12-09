import { execFileSync } from "node:child_process";
import { expect, test } from "vitest";

interface Module {
  source: string;
  dependencies: { resolved: string }[];
}

const foundation = "src/layout/math/";
const rational = "src/layout/relations/rational.ts";

const internalAdapters = new Map([
  ["src/layout/policy/preference-route.ts", ["budget", "scope"]],
  [
    "src/layout/policy/preference-scope.ts",
    ["budget", "formula", "ledger", "revision-meter", "scope"],
  ],
  [
    "src/layout/policy/relation-port.ts",
    ["budget", "ledger", "resource-values", "scope"],
  ],
  [
    "src/layout/policy/relation-preferences.ts",
    ["budget", "revision-meter", "revision-trial", "scope"],
  ],
  ["src/layout/shadow/compile.ts", ["ledger", "scope", "values"]],
  ["src/layout/shadow/source.ts", ["budget"]],
  ["src/layout/shadow/work.ts", ["budget", "resource-values"]],
]);

const relations = "src/layout/relations/";
// Exact producer seams and their audited neutral transitive closure.
const producerEdges = new Map([
  ["affine-account.ts", ["rational-operations.ts"]],
  ["affine-feasibility.ts", ["rational-operations.ts"]],
  ["affine-program.ts", ["exact-simplex.ts", "rational-operations.ts"]],
  ["affine-support.ts", ["rational-operations.ts"]],
  ["affine-fixedness.ts", ["affine-state.ts"]],
  ["affine-lift.ts", ["rational-operations.ts"]],
  ["affine-reduction.ts", ["affine-state.ts"]],
  ["affine-view.ts", ["affine-state.ts"]],
  ["grid-hermite.ts", ["integer-hermite.ts"]],
  ["grid-arithmetic.ts", ["integer-hermite.ts"]],
]);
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
]);
const namedEdge = (edges: readonly string[] | undefined, target: string) =>
  edges?.some((file) => target === relations + file) ?? false;

test("foundation stays neutral; preference and shadow adapters stay isolated", () => {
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
    for (const { resolved } of dependencies)
      if (resolved.startsWith("src/layout/shadow/"))
        expect(
          source.startsWith("src/layout/shadow/"),
          `${source} imports shadow execution`,
        ).toBe(true);
    if (!source.startsWith("src/layout/policy/"))
      expect(
        dependencies.some(({ resolved }) =>
          resolved.startsWith("src/layout/policy/"),
        ),
        source,
      ).toBe(false);
    for (const { resolved } of dependencies) {
      const kernel =
        source.startsWith(relations) &&
        kernelEdges.get(source.slice(relations.length));
      if (kernel)
        expect(
          namedEdge(kernel, resolved),
          `${source} imports ${resolved}`,
        ).toBe(true);
      if (source.startsWith(foundation))
        expect(
          resolved.startsWith(foundation) ||
            resolved === rational ||
            namedEdge(
              producerEdges.get(source.slice(foundation.length)),
              resolved,
            ),
          `${source} imports ${resolved}`,
        ).toBe(true);
      else
        expect(
          resolved.startsWith(foundation) &&
            !internalAdapters
              .get(source)
              ?.some((name) => resolved === `${foundation}${name}.ts`),
          `${source} imports new foundation code`,
        ).toBe(false);
    }
  }
});
