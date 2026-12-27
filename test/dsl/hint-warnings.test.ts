import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";
import { hintWarnings } from "../../src/dsl/hint-warnings.js";
import { loadProgram, runAll, toSourceMap } from "../../src/dsl/index.js";
import { dagreEngine } from "../../src/layout/dagre.js";
import { elkEngine } from "../../src/layout/elk.js";
import { check, layout } from "../../src/layout/index.js";

const cli = join(process.cwd(), "dist/dsl/cli.js");
const original = readFileSync("examples/dsl/corpus/kitchen.cmp", "utf8");
const repairs = "place steak right-of pan";
const crossings = "place burner1 right-of burner2";
let root: string;
beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "cmap-hints-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

function writing(...places: string[]) {
  const file = "kitchen.cmp";
  const text = original + "\n" + places.join("\n") + "\n";
  writeFileSync(join(root, file), text);
  return { file, text };
}

function command(...args: string[]) {
  return spawnSync(process.execPath, [cli, ...args], {
    cwd: root,
    encoding: "utf8",
  });
}

test("the kitchen preference removes the hard defect and the stated relation holds", async () => {
  const { file, text } = writing(repairs);
  const program = loadProgram(file, () => text);
  const source = toSourceMap(program, runAll(program));
  for (const engine of [dagreEngine, elkEngine]) {
    const report = check(source, await layout(source, engine));
    expect(report.hard).toBe(0);
    expect(
      report.constraints.find((hint) => hint.kind === "relation")?.holds,
    ).toBe(true);
  }
  expect(command("check", "--drawing", file).status).toBe(0);
});

test.each([
  [crossings, 'arrows would cross: arrow "'],
  ["place burner1 below potatoes", 'an arrow would run inside a box: arrow "'],
])("a refused preference says why: %s", (place, reason) => {
  const { file } = writing(place);
  const result = command("check", "--drawing", file);
  expect(result.status).toBe(0); // The finished drawing repairs the steak obstruction.
  expect(result.stdout).toContain(`warning  kitchen.cmp:`);
  expect(result.stdout).toContain(`:1: ${place} is not followed: ${reason}`);
  expect(result.stdout).toContain("ok    kitchen.cmp: drawing");
  const preview = command("preview", file);
  expect(preview.status).toBe(0);
  expect(preview.stderr).toContain(`${place} is not followed: ${reason}`);
});

test("a contradictory place names the earlier line and is a warning in JSON", () => {
  const { file } = writing(repairs, "place pan right-of steak");
  const { status, stdout } = command("check", "--drawing", "--json", file);
  expect(status).toBe(0);
  const [{ diagnostics }] = JSON.parse(stdout);
  expect(diagnostics).toEqual([
    expect.objectContaining({
      severity: 2,
      code: "hint-not-followed",
      message: expect.stringMatching(
        /place pan right-of steak is not followed: it contradicts kitchen\.cmp:\d+:1 \(place steak right-of pan\)/,
      ),
      data: { kind: "model", path: "layout.hints[1]" },
    }),
  ]);
});

test.each([[], ["--drawing"]])(
  "JSON maps name the path of a refused hint (%j)",
  (...args) => {
    const map = JSON.parse(readFileSync("examples/coffee/map.json", "utf8"));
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
    writeFileSync(join(root, "coffee.json"), JSON.stringify(map));
    const { status, stdout } = command("check", ...args, "coffee.json");
    expect(status).toBe(0);
    expect(stdout).toContain(
      "warning  coffee.json:layout.hints[0]: side hint is not followed",
    );
  },
);

test("a refused hint names what layout found in its way", () => {
  const seen: string[] = [];
  const say = hintWarnings(
    ({ message }) => seen.push(message.replace(/.*not followed: /, "")),
    [],
    (id) => ({ text: `<${id}>` }),
  );
  const hint = {
    kind: "relation" as const,
    node: "a",
    side: "right" as const,
    of: "b",
    strength: "preferred" as const,
    origin: "stated" as const,
    path: "layout.hints[0]",
  };
  const hard = {
    ...hint,
    reason: "unsupported" as const,
    message: "it would add hard defects",
  };
  say([
    { ...hard, conflicts: ["pay", "node:shop"] },
    { ...hard, conflicts: ["a", "b", "c", "d", "e", "f"] },
    { ...hard, conflicts: [] },
    { ...hint, reason: "contradiction", conflicts: ["lanes.a", hint.path] },
    { ...hint, reason: "undecided", conflicts: ["layout.hints[1]"] },
  ]);
  expect(seen).toEqual([
    "it would add hard defects (<pay>, <node:shop>)",
    "it would add hard defects (<a>, <b>, <c>, <d> and 2 more)",
    "it would add hard defects",
    "it contradicts <lanes.a>",
    "layout could not find a drawing that follows it",
  ]);
});

test("reports structured defects without changing the selected drawing", async () => {
  const { file, text } = writing(crossings);
  const program = loadProgram(file, () => text);
  const source = toSourceMap(program, runAll(program));
  const notifications: unknown[] = [];
  const rendered = await layout(source, dagreEngine, {
    onUnsupportedHints: (hints) => notifications.push(...hints),
  });
  expect(rendered).toEqual(await layout(source, dagreEngine));
  expect(notifications).toEqual([
    expect.objectContaining({
      path: "layout.hints[0]",
      message: "rerouting would add crossings",
      defects: expect.arrayContaining([
        {
          kind: "crossing",
          objects: [
            expect.stringMatching(/^line:/),
            expect.stringMatching(/^line:/),
          ],
        },
      ]),
    }),
  ]);
});

test("watch names the drawing defect behind a refused preference", async () => {
  const { file } = writing(crossings);
  const child = spawn(process.execPath, [cli, "watch", file, "--port", "0"], {
    cwd: root,
  });
  const closed = once(child, "close");
  let output = "";
  child.stdout.setEncoding("utf8").on("data", (chunk: string) => {
    output += chunk;
  });
  try {
    await expect
      .poll(() => output, { timeout: 5000 })
      .toContain(`${crossings} is not followed: arrows would cross: arrow "`);
  } finally {
    child.kill();
    await closed;
  }
});
