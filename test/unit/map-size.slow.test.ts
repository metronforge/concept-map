import { sizeWarning } from "../../src/dsl/cli/map-size.js";
import { spawnSync } from "node:child_process";
import { globSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, expect, test } from "vitest";
import { scaleMap } from "../../scripts/layout-scale.mjs";
import { layout } from "../../src/layout/index.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import { resolvedMaps } from "./fixtures/maps.js";

const root = mkdtempSync(join(tmpdir(), "map-size-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const cli = join(process.cwd(), "dist/dsl/cli.js");
function run(status: number, ...args: string[]) {
  const result = spawnSync(process.execPath, [cli, "check", ...args], {
    cwd: root,
    encoding: "utf8",
  });
  expect(result.status, result.stderr + result.stdout).toBe(status);
  return result.stdout;
}
const check = (...args: string[]) => run(0, ...args);
function write(file: string, map: unknown) {
  writeFileSync(join(root, file), JSON.stringify(map));
  return file;
}
const advice =
  " are more than the tested 60 and 70. The drawing can be slow or hard to read. Split the map, or show only the part that a story needs.";
function expectWarning(file: string, counts: string, path?: string) {
  const args = file.endsWith(".cmp") ? ["--drawing", file] : [file];
  const message = counts + advice;
  const text = check(...args);
  const at = path ? file + ":" + path : file;
  expect(text.split("\n").filter((line) => line.startsWith("warning"))).toEqual(
    [`warning  ${at}: ${message}`],
  );
  expect(text.indexOf("warning")).toBeLessThan(text.lastIndexOf("ok    "));
  expect(JSON.parse(check("--json", ...args))).toEqual([
    {
      file,
      diagnostics: [
        expect.objectContaining({
          code: "map-too-large",
          severity: 2,
          message,
          data: { kind: "model", ...(path ? { path } : {}) },
        }),
      ],
    },
  ]);
}
function boundary() {
  return scaleMap({ count: 60, shape: "returns", pins: false });
}

test("60 boxes and 70 arrows pass, one more box warns once", () => {
  const map = boundary();
  const file = write("boxes.json", map);
  expect(check(file)).not.toContain("warning");
  expect(JSON.parse(check("--json", file))).toEqual([
    { file, diagnostics: [] },
  ]);
  map.nodes.extra = { label: "Extra", layer: "body" };
  expectWarning(write(file, map), "61 boxes and 70 arrows", "nodes");
});

test("one extra arrow warns on edges", () => {
  const map = boundary();
  map.edges.extra = { from: "n59", to: "n52" };
  expectWarning(write("arrows.json", map), "60 boxes and 71 arrows", "edges");
});

test("a laid-out map over both counts warns only on nodes", async () => {
  const map = scaleMap({ count: 61, shape: "returns", pins: false });
  const drawn = await layout(map, dagreEngine);
  expectWarning(write("drawn.json", drawn), "61 boxes and 72 arrows", "nodes");
});

test("--drawing names only the process file", () => {
  const ids = Array.from({ length: 61 }, (_, i) => "p" + i);
  const text = [
    "entity Person {}",
    ...ids.map((id) => `${id}: Person "${id}"`),
    "op pass(to: Person) by sender: Person {}",
    'scenario "Relay" {',
    ...ids
      .slice(1)
      .map((id, i) => `step "Pass ${i}": pass(${id}) by ${ids[i]}`),
    "}",
  ].join("\n");
  writeFileSync(join(root, "relay.cmp"), text);
  expect(check("relay.cmp")).not.toContain("warning");
  expectWarning("relay.cmp", "61 boxes and 60 arrows");
});

test("only the oversized control warns among example and book maps", () => {
  const files = globSync("examples/*/map.json").map((file) =>
    join(process.cwd(), file),
  );
  const books = resolvedMaps().map(({ id, map }) => write(id + ".json", map));
  const control = boundary();
  control.nodes.extra = { label: "Extra", layer: "body" };
  const results = [
    ...JSON.parse(check("--json", ...files, write("control.json", control))),
    // Existing drawing defects in the book maps still fail the check.
    ...JSON.parse(run(1, "--json", ...books)),
  ];
  expect(results).toHaveLength(files.length + books.length + 1);
  expect(
    results.flatMap(
      ({
        file,
        diagnostics,
      }: {
        file: string;
        diagnostics: { code: string }[];
      }) =>
        diagnostics.filter((d) => d.code === "map-too-large").map(() => file),
    ),
  ).toEqual(["control.json"]);
});

test("size warnings use singular nouns for one box or arrow", () => {
  const map = scaleMap({ count: 61, shape: "returns", pins: false });
  expect(sizeWarning({ ...map, nodes: { one: map.nodes.n0 } })?.message).toBe(
    "1 box and 72 arrows" + advice,
  );
  expect(sizeWarning({ ...map, edges: { one: map.edges.e0 } })?.message).toBe(
    "61 boxes and 1 arrow" + advice,
  );
});
