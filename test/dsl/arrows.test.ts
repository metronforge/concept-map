import { expect, test } from "vitest";
import {
  loadProgram,
  parse,
  print,
  runAll,
  toSourceMap,
} from "../../src/dsl/index.js";
import { programFromSource } from "../../src/dsl/program.js";

const declarations = `entity State { line: boolean = false }
op arrow(color: State) by actor: State {
  outcome denied when not color.line { effect color.line := true }
  outcome allowed when color.line
}
color: State
line: State`;

const rules = `arrow arrow "General" line solid
arrow arrow outcome denied "Denied" line dashed color "#b3261e"`;

const scenario = (view: string) => `scenario "Try an action" {
  view ${view}
  step "First": arrow(color) by line outcome denied
  step "Second": arrow(color) by line outcome allowed
  step "Again": arrow(color) by line outcome allowed actual "failed"
}`;

test("arrow, line and color stay contextual and the formatter is idempotent", () => {
  const source = `${declarations}\n\n${rules}\n\n${scenario("interaction")}`;
  const text = print(parse(source));
  expect(text).toContain(
    'arrow arrow outcome denied "Denied" line dashed color "#b3261e"',
  );
  expect(print(parse(text))).toBe(text);
  expect(
    programFromSource(text).instances.map((instance) => instance.name),
  ).toEqual(["color", "line"]);
});

test.each([
  ['arrow absent "A"', /unknown operation "absent"/],
  ['arrow arrow outcome absent "A"', /no outcome "absent"/],
  ['arrow arrow "A" line wavy', /unknown line "wavy"/],
  ['arrow arrow "A" color "red"', /invalid color "red"/],
  ['arrow arrow "A"\narrow arrow "B"', /duplicate arrow for "arrow"/],
] as const)("reports %s at its source position", (declaration, reason) => {
  expect(() =>
    programFromSource(`${declarations}\n${declaration}`, "bad.cmp"),
  ).toThrow(
    new RegExp(
      `bad\\.cmp:${declarations.split("\n").length + declaration.split("\n").length}:1: .*${reason.source}`,
    ),
  );
});

test.each(["interaction", "states color"])(
  "annotates %s arrows without changing sharing or conflicts",
  (view) => {
    const plain = programFromSource(`${declarations}\n${scenario(view)}`);
    const styled = programFromSource(
      `${declarations}\n${rules}\n${scenario(view)}`,
    );
    const before = toSourceMap(plain, runAll(plain));
    const after = toSourceMap(styled, runAll(styled));
    const edges = Object.values(after.edges);
    const denied = edges.find((edge) => edge.label === "arrow / denied")!;
    const allowed = edges.find((edge) => edge.label === "arrow / allowed")!;
    expect(after.edgeKinds?.[denied.kind!]).toEqual({
      label: "Denied",
      line: "dashed",
      color: "#b3261e",
    });
    expect(after.edgeKinds?.[allowed.kind!]).toEqual({
      label: "General",
      line: "solid",
    });
    expect(edges.find((edge) => edge.label === "actual")).not.toHaveProperty(
      "kind",
    );
    delete after.edgeKinds;
    for (const edge of edges) delete edge.kind;
    expect(JSON.stringify(after)).toBe(JSON.stringify(before));
  },
);

test("the main file replaces only an imported rule with the same target", () => {
  const files = new Map([
    ["lib.cmp", `${declarations}\n${rules}`],
    [
      "main.cmp",
      `use "lib.cmp"\narrow arrow outcome denied "Main" line dotted\n${scenario("interaction")}`,
    ],
  ]);
  const program = loadProgram("main.cmp", (file) => files.get(file)!);
  const map = toSourceMap(program, runAll(program));
  expect(Object.values(map.edgeKinds ?? {})).toEqual([
    { label: "Main", line: "dotted" },
    { label: "General", line: "solid" },
  ]);
});
