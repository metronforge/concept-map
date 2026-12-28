import { expect, test } from "vitest";
import { makeDraft } from "../../../src/dsl/cli/draft/process.js";
import { makeReplay } from "../../../src/dsl/cli/replay/replay.js";
import { programFromSource } from "../../../src/dsl/program.js";
import { runAll, toSourceMap } from "../../../src/dsl/index.js";
import { runFile, type RunEvent } from "../../../src/schema/playwright-run.js";
import { calls, state, visit } from "./draft-cases.js";
import { run } from "./replay-drawing.js";

const note =
  "// Boxes with a number in brackets can be the same state. The test does not say so.";
const click = visit("click", "Change");
const style = state("Save", "toHaveCSS", { property: "color" });
const attr = state("Save", "toHaveAttribute", { property: "title", not: true });
const pattern = state("Role", "toHaveText");
const known = state("Save", "toBeEnabled");
function draw(events: RunEvent[]) {
  const file = runFile.parse(run(events));
  const source = makeDraft(file);
  const program = programFromSource(source);
  const map = toSourceMap(program, runAll(program));
  return {
    source,
    boxes: Object.values(map.nodes).map((n) => n.label),
    loops: Object.values(map.edges).filter((e) => e.from === e.to),
  };
}

test("names the property in the wanted and observed states in draft and replay", () => {
  const failed = {
    ...style,
    failed: true,
    check: {
      ...style.check!,
      seen: "opposite" as const,
      seenText: "rgb(255, 0, 0)",
    },
  };
  const file = run([attr, click, failed], "failed");
  const draft = makeDraft(file);
  const replay = makeReplay(programFromSource(draft), file, {}, "draft.cmp");
  for (const source of [draft, replay.source]) {
    expect(source).toContain(
      "Save does not have the expected attribute (title)",
    );
    expect(source).toContain("Save has the expected style (color)");
    expect(source).toContain('actual "Save: color rgb(255, 0, 0)"');
  }
});

test.each([
  { checks: [style], name: "Save has the expected style (color)" },
  { checks: [pattern], name: "Role has the expected text" },
  { checks: [{ ...pattern, check: undefined }], name: "Role is as expected" },
  { checks: [known, pattern], name: "Save is enabled +1" },
  {
    checks: [state("List", "toHaveValues")],
    name: "List has the expected values",
  },
])("keeps visits to $name separate", ({ checks, name }) => {
  const { boxes, loops, source } = draw([
    ...checks,
    click,
    ...checks,
    click,
    ...checks,
  ]);
  expect(boxes).toEqual(["Start", name, name + " (2)", name + " (3)"]);
  expect(loops).toHaveLength(0);
  expect(source.split("\n").filter((line) => line === note)).toHaveLength(1);
  expect(draw(checks).source).not.toContain(note);
});

test("only known expectations loop, even when the labels look the same", () => {
  const numbered = state("Role", "toHaveText", { value: 1 });
  const answer = {
    ...calls[0]!,
    target: { method: "GET", path: "/test", from: "test" as const },
  };
  const mixed = draw([numbered, click, pattern]);
  expect(mixed.boxes).toHaveLength(3);
  expect(mixed.source).not.toContain(note);
  for (const check of [known, numbered, answer]) {
    const result = draw([check, click, check]);
    expect(result.loops).toHaveLength(1);
    expect(result.source).not.toContain(note);
  }
  expect(draw([style, click, attr]).source).not.toContain(note);
});

test.each(["toHaveCSS", "toHaveAttribute"] as const)(
  "old version 1 %s values cannot prove equality",
  (is) => {
    const old = state("Save", is, { text: "legacy", value: 2 });
    const { boxes, loops, source } = draw([old, click, old]);
    expect(boxes).toHaveLength(3);
    expect(loops).toHaveLength(0);
    expect(source).not.toContain("legacy");
    expect(source).not.toContain("style 2");
    expect(source).not.toContain("attribute 2");
  },
);

test("a known value and two patterns sharing a label get consecutive numbers", () => {
  const numbered = state("Role", "toHaveText", { value: 1 });
  const { boxes, source } = draw([
    numbered,
    click,
    pattern,
    click,
    pattern,
    click,
    numbered,
  ]);
  expect(boxes).toEqual([
    "Start",
    "Role has the expected text",
    "Role has the expected text (2)",
    "Role has the expected text (3)",
  ]);
  expect(source).toContain(note);
});
