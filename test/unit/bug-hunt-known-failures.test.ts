import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { parse, print } from "../../src/dsl/index.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import { isLayoutError, layout } from "../../src/layout/index.js";
import {
  renderSvg,
  ResolvedMapSchema,
  SourceMapSchema,
} from "../../src/index.js";

function oneNode(label: string, target = "a") {
  return {
    format: 3,
    id: "map",
    title: "Map",
    layers: { main: { label: "Main" } },
    nodes: { a: { label, layer: "main" } },
    scenarios: [
      {
        id: "run",
        label: "Run",
        steps: [{ id: "show", title: "Show", text: "", show: [target] }],
      },
    ],
  };
}

// Seed 569, reduced from a generated unknown step reference. The source
// schema accepts it, but validateReferences throws a plain Error.
test.skip("layout reports a typed error for a dangling node reference", async () => {
  const source = SourceMapSchema.parse(oneNode("A", "b"));
  const result = await layout(source, dagreEngine).catch(
    (error: unknown) => error,
  );
  expect(isLayoutError(result)).toBe(true);
});

// Seed 595, reduced to a single decimal with the shortest digit count that
// overflows. The lexer accepts it, then Number and print turn it into a name.
test.skip("print and parse preserve an accepted decimal as a number", () => {
  const original = parse("define a() = 2" + "0".repeat(308));
  expect(parse(print(original)).defines[0]?.body.kind).toBe(
    original.defines[0]?.body.kind,
  );
});

// Seed 569, reduced from redirecting Kitchen's oilReady body to itself.
// The interpreter recurses until it throws a native RangeError.
test.skip("all three check modes give a DSL diagnostic for a recursive definition", () => {
  const root = mkdtempSync(join(tmpdir(), "cmap-recursive-"));
  try {
    const path = join(root, "recursive.cmp");
    writeFileSync(
      path,
      'define f() = f()\nscenario "Run" { end "Done" { f() } }\n',
    );
    for (const args of [[], ["--coverage"], ["--all-orders"]]) {
      const result = spawnSync(
        process.execPath,
        ["dist/dsl/cli.js", "check", ...args, path],
        {
          encoding: "utf8",
          timeout: 4000,
        },
      );
      expect(result.status, result.stderr).toBe(1);
      expect(result.stderr, args.join(" ")).not.toContain("RangeError");
      expect(result.stdout).toContain("FAIL");
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// Seed 569, reduced to one NUL. The schema accepts the label and SVG
// escaping leaves the control byte in the text, which is invalid XML.
test.skip("renderSvg does not serialize a literal NUL in a label", () => {
  const input = oneNode("\u0000");
  const drawing = ResolvedMapSchema.parse({
    ...input,
    nodes: { a: { ...input.nodes.a, box: [10, 10, 30, 30] } },
    viewBox: [50, 50],
  });
  expect(renderSvg(drawing)).not.toContain("\u0000");
});
