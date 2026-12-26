import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { dagreEngine } from "../../src/layout/dagre.js";
import { layout } from "../../src/layout/index.js";
import { SourceMapSchema } from "../../src/schema.js";

const coffee = "examples/coffee/map.json";
const kitchen = "examples/dsl/corpus/kitchen.cmp";
const source = () => JSON.parse(readFileSync(coffee, "utf8"));
let root: string;
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "cmap-json-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

const command = (...args: string[]) =>
  spawnSync(process.execPath, ["dist/dsl/cli.js", "check", ...args], {
    encoding: "utf8",
  });
function checkText(text: string) {
  const file = join(root, "map.json");
  writeFileSync(file, text);
  const { status, stdout, stderr } = command(file);
  expect(stderr).toBe("");
  return { status, stdout: stdout.replaceAll(file, "map.json") };
}

test("checks JSON maps and process files in one call, in the given order", () => {
  const result = command(coffee, kitchen);
  expect(result.status).toBe(0);
  expect(result.stdout).toBe(
    `ok    ${coffee}: 3 nodes, 5 arrows, 2 scenarios\n` +
      `ok    ${kitchen}: "Dinner" (9 steps) -> Dinner is served\n`,
  );
});

test("a failing map does not hide the files after it", () => {
  const missing = join(root, "missing.json");
  const result = command(missing, coffee);
  expect(result.status).toBe(1);
  expect(result.stdout).toContain(`FAIL  ${missing}: ENOENT`);
  expect(result.stdout).toContain(`ok    ${coffee}`);
});

test("names every wrong reference with its path", () => {
  const map = source();
  map.scenarios[0].steps[0].edges = ["teleport"];
  map.scenarios[0].steps[1].show = ["nobody"];
  expect(checkText(JSON.stringify(map))).toEqual({
    status: 1,
    stdout:
      "FAIL  map.json: scenarios[0].steps[0].edges: unknown edge “teleport”\n" +
      "      scenarios[0].steps[1].show: unknown node “nobody”\n",
  });
});

test("reports wrong fields by path and shortens a long list", () => {
  const nodes = Object.fromEntries(
    Array.from({ length: 12 }, (_, i) => [`n${i}`, { layer: "process" }]),
  );
  const { status, stdout } = checkText(JSON.stringify({ ...source(), nodes }));
  expect(status).toBe(1);
  expect(stdout).toMatch(/^FAIL {2}map\.json: nodes\.n0\.label: /);
  expect(stdout).toMatch(/\n {6}and \d+ more\n$/);
  expect(stdout.trimEnd().split("\n")).toHaveLength(11);
});

test("text that is not JSON fails without a stack trace", () => {
  const { status, stdout } = checkText('{"format": 3,');
  expect(status).toBe(1);
  expect(stdout).toMatch(/^FAIL {2}map\.json: .+\n$/);
});

test("a map with coordinates is checked as drawn", async () => {
  const drawn = await layout(SourceMapSchema.parse(source()), dagreEngine);
  expect(checkText(JSON.stringify(drawn)).status).toBe(0);
  const [first, second] = Object.values(drawn.nodes);
  second!.box = [...first!.box];
  const { status, stdout } = checkText(JSON.stringify(drawn));
  expect(status).toBe(1);
  expect(stdout).toContain("boxes overlap: ");
});

test.each(["--coverage", "--all-orders"])(
  "%s explains that it needs a process",
  (flag) => {
    const result = command(flag, coffee);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain("they need a .cmp file");
    expect(result.stdout).toBe("");
  },
);
