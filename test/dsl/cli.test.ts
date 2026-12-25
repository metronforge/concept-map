import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, test } from "vitest";
import { SourceMapSchema } from "../../src/schema.js";

const cli = "dist/dsl/cli.js";
const kitchen = "examples/dsl/corpus/kitchen.cmp";
const command = (...args: string[]) =>
  spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });

test("the commands keep their output and error status", () => {
  const check = command("check", kitchen);
  expect(check.status).toBe(0);
  expect(check.stdout).toBe(
    `ok    ${kitchen}: "Dinner" (9 steps) -> Dinner is served\n`,
  );
  expect(JSON.parse(command("compile", kitchen).stdout).file).toBe(kitchen);
  expect(
    JSON.parse(command("run", kitchen, "--scenario", "Dinner").stdout).end,
  ).toBe("Dinner is served");
  const bad = command("run", kitchen, "--scenario", "Lunch");
  expect(bad.status).toBe(1);
  expect(bad.stderr).toBe('no scenario named "Lunch"\n');
  expect(
    SourceMapSchema.parse(JSON.parse(command("map", kitchen).stdout)).format,
  ).toBe(3);
  const usage = command("draw", kitchen);
  expect(usage.status).toBe(2);
  expect(usage.stderr).toMatch(/^Usage:\n/);
});

test("the preview command writes an offline page with a fitted figure", () => {
  const dir = mkdtempSync(join(tmpdir(), "concept-map-preview-"));
  try {
    const out = join(dir, "kitchen.html");
    const preview = command("preview", kitchen, "-o", out);
    expect(preview.status, preview.stderr).toBe(0);
    expect(preview.stdout).toBe(`wrote ${out}\n`);
    const html = readFileSync(out, "utf8");
    expect(html).toContain(" data-map-fit ");
    expect(html).toContain('id="source-map"');
    expect(html).not.toMatch(/<script[^>]+src=/);
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
});

test("missing peers produce one actionable line", () => {
  const dir = mkdtempSync(join(tmpdir(), "concept-map-peers-"));
  try {
    const cliDir = join(dir, "dist", "dsl");
    mkdirSync(cliDir, { recursive: true });
    const isolated = join(cliDir, "cli.js");
    copyFileSync(cli, isolated);
    copyFileSync("dist/dsl/errors.js", join(cliDir, "errors.js"));
    copyFileSync("package.json", join(dir, "package.json"));
    const run = () =>
      spawnSync(process.execPath, [isolated, "preview", kitchen], {
        encoding: "utf8",
      });
    const noParser = run();
    expect(noParser.status).toBe(1);
    expect(noParser.stderr).toMatch(/^.*npm install chevrotain@\^13\.4\.0\n$/);
    mkdirSync(join(dir, "node_modules"));
    symlinkSync(
      resolve("node_modules/chevrotain"),
      join(dir, "node_modules/chevrotain"),
      "junction",
    );
    const noEngine = run();
    expect(noEngine.status).toBe(1);
    expect(noEngine.stderr).toMatch(
      /^.*npm install @dagrejs\/dagre@\^3\.1\.3\n$/,
    );
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
});

test("check, map and preview report variables left out of the table", () => {
  const dir = mkdtempSync(join(tmpdir(), "concept-map-variable-cap-"));
  try {
    const input = join(dir, "many.cmp");
    const properties = Array.from({ length: 9 }, (_, i) => `p${i + 1}`);
    writeFileSync(
      input,
      `
entity Gauge { ${properties.map((p) => `${p}: number = 0`).join("\n")} }
gauge: Gauge
op record(g: Gauge) {
  ${properties.map((p) => `effect g.${p} := 1`).join("\n")}
}
scenario "Read" { step "Read all": record(gauge) }
`,
    );
    for (const args of [
      ["check", input],
      ["map", input],
      ["preview", input, "-o", join(dir, "p.html")],
    ]) {
      const result = command(...args);
      expect(result.status, result.stderr).toBe(0);
      expect(result.stderr).toMatch(/: 1 variable left out of the table\n$/);
      if (args[0] === "map")
        expect(JSON.parse(result.stdout).scenarios[0].variables).toEqual(
          properties.slice(0, 8).map((p) => `gauge.${p}`),
        );
    }
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
});
