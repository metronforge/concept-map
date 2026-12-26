import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { toSourceMap } from "../../src/dsl/adapter.js";
import { run as runScenarioCommand } from "../../src/dsl/cli/commands.js";
import { errorCodes } from "../../src/dsl/error-codes.js";
import { isDslError, relatedErrors } from "../../src/dsl/errors.js";
import { runAll } from "../../src/dsl/interpreter.js";
import { loadProgram } from "../../src/dsl/program.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import { layout } from "../../src/layout/index.js";
import { SourceMapSchema } from "../../src/schema.js";

const repo = process.cwd();
const cli = join(repo, "dist/dsl/cli.js");
const negative = "test/dsl/negative";
let root: string;
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "cmap-diagnostics-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

const write = (name: string, text: string) =>
  writeFileSync(join(root, name), text);
const run = (...args: string[]) =>
  spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: "utf8" });
const checkJson = (...files: string[]) => {
  const result = run("check", "--json", ...files);
  expect(result.stderr).toBe("");
  return { status: result.status, files: JSON.parse(result.stdout) };
};

function observe(file: string, work: () => unknown, covered: Set<string>) {
  try {
    work();
    expect.unreachable(file);
  } catch (error) {
    if (!isDslError(error)) throw error;
    for (const diagnostic of relatedErrors(error)) covered.add(diagnostic.code);
  }
}

/** These errors need every order, so a plain check does not find them. */
function orderCodes(covered: Set<string>) {
  const directory = join(repo, negative, "all-orders");
  const files = readdirSync(directory).map((name) => join(directory, name));
  const { status, files: checked } = checkJson("--all-orders", ...files);
  expect(status).toBe(1);
  for (const { file, diagnostics } of checked) {
    expect(diagnostics, file).toHaveLength(1);
    covered.add(diagnostics[0].code);
  }
}

async function mapCodes(covered: Set<string>) {
  const source = JSON.parse(
    readFileSync(join(repo, "examples/coffee/map.json"), "utf8"),
  );
  write("syntax.json", "{");
  write("keys.json", JSON.stringify({ ...source, extra: true }));
  write(
    "reference.json",
    JSON.stringify({ ...source, conceptScenario: "no-such-scenario" }),
  );
  const drawing = await layout(SourceMapSchema.parse(source), dagreEngine);
  const [first, second] = Object.values(drawing.nodes);
  second!.box = [...first!.box];
  write("drawn.json", JSON.stringify(drawing));
  const { status, files } = checkJson(
    "syntax.json",
    "keys.json",
    "reference.json",
    "drawn.json",
  );
  expect(status).toBe(1);
  for (const file of files)
    for (const error of file.diagnostics) covered.add(error.code);
}

test("each stable diagnostic code is produced by real input", async () => {
  const covered = new Set<string>();
  const execute = (path: string, read: (file: string) => string) => {
    const program = loadProgram(path, read);
    return toSourceMap(program, runAll(program));
  };
  for (const name of readdirSync(negative).filter((name) =>
    name.endsWith(".cmp"),
  )) {
    const path = resolve(negative, name);
    observe(
      name,
      () => execute(path, (file) => readFileSync(file, "utf8")),
      covered,
    );
  }
  for (const content of [
    `rule infinity = ${"9".repeat(310)}`,
    'rule broken = false\nscenario "Check" {}',
    'define recurse() = recurse()\nscenario "Check" { end "Done" { recurse() } }',
  ])
    observe(content, () => execute("literal.cmp", () => content), covered);
  write("scenario.cmp", 'scenario "Dinner" {}');
  const missing = run("run", "scenario.cmp", "--scenario", "Dinnre");
  expect(missing.stderr).toContain('fix: did you mean "Dinner"?');
  observe(
    "unknown scenario",
    () =>
      runScenarioCommand(
        "examples/dsl/corpus/kitchen.cmp",
        "--scenario",
        "Dinnre",
      ),
    covered,
  );
  const map = JSON.parse(
    readFileSync(join(repo, "examples/coffee/map.json"), "utf8"),
  );
  map.layout = {
    hints: [
      {
        kind: "side",
        edge: Object.keys(map.edges)[0],
        end: "from",
        side: "left",
      },
    ],
  };
  write("hint.json", JSON.stringify(map));
  const warning = checkJson("hint.json");
  expect(warning.status).toBe(0);
  expect(warning.files[0].diagnostics[0].severity).toBe(2);
  covered.add(warning.files[0].diagnostics[0].code);
  orderCodes(covered);
  await mapCodes(covered);
  expect([...covered].sort()).toEqual([...errorCodes].sort());
});

test("JSON check groups imports, includes empty successes and keeps all diagnostics", () => {
  write(
    "library.cmp",
    Array.from({ length: 23 }, (_, i) => `rule r${i} = ${i}\n`).join(""),
  );
  write("loads.cmp", 'use "library.cmp"');
  write("ok.cmp", 'scenario "Done" { end "Done" { true } }');
  const { status, files } = checkJson("--all-orders", "loads.cmp", "ok.cmp");
  expect(status).toBe(1);
  expect(
    files.map(
      ({ file, diagnostics }: { file: string; diagnostics: unknown[] }) => [
        file,
        diagnostics.length,
      ],
    ),
  ).toEqual([
    ["loads.cmp", 0],
    ["library.cmp", 23],
    ["ok.cmp", 0],
  ]);
  expect(files[1].diagnostics[0]).toEqual({
    range: {
      start: { line: 0, character: 10 },
      end: { line: 0, character: 10 },
    },
    severity: 1,
    source: "concept-map",
    code: "invalid-type",
    message: "0 is not true or false",
    data: { kind: "model" },
  });
});

test("syntax diagnostic separates expectation and contextual keyword correction", () => {
  write("c.cmp", 'scenario "Go" effect');
  expect(checkJson("c.cmp").files[0].diagnostics[0]).toEqual({
    range: {
      start: { line: 0, character: 14 },
      end: { line: 0, character: 20 },
    },
    severity: 1,
    source: "concept-map",
    code: "unexpected-token",
    message: 'unexpected "effect", expected "{"',
    data: { kind: "syntax" },
  });
  write("c.cmp", "op go() { requiers true }");
  expect(checkJson("c.cmp").files[0].diagnostics[0].data.fix).toBe(
    'did you mean "requires"?',
  );
  write("c.cmp", 'scearnio "Go" {}');
  expect(checkJson("c.cmp").files[0].diagnostics[0].data.fix).toBe(
    'did you mean "scenario"?',
  );
});

test("fmt --check keeps the plain file list and prints its corrective command once", () => {
  write("fmt.cmp", "op go()");
  const { status, stdout, stderr } = run("fmt", "--check", "fmt.cmp");
  expect(status).toBe(1);
  expect(stdout).toBe("fmt.cmp\n");
  expect(stderr).toBe('run "concept-map fmt" with these files.\n');
});
