import { readFileSync, readdirSync } from "node:fs";
import * as fc from "fast-check";
import { expect, test } from "vitest";
import {
  loadProgram,
  parse,
  print,
  runAll,
  toSourceMap,
} from "../../src/dsl/index.js";
import type { Program, Trace, Val } from "../../src/dsl/index.js";
import { programFromSource } from "../../src/dsl/program.js";
import { SourceMapSchema, type SourceMap } from "../../src/schema.js";
import { validateReferences } from "../../src/schema/references.js";
import { stepSpan, variableRows } from "../../src/model/variables.js";

const read = (file: string) => readFileSync(file, "utf8");

function wording(value: Val | undefined, program: Program): string {
  if (value === undefined) return "unset";
  if (value === null) return "none";
  if (typeof value !== "object") return String(value);
  if ("ref" in value)
    return (
      program.instances.find((instance) => instance.name === value.ref)
        ?.label ?? value.ref
    );
  if ("enum" in value) return value.enum;
  if (!value.set.length) return "{ }";
  return `{ ${value.set.map((item) => wording(item, program)).join(", ")} }`;
}

function expectedValue(program: Program, state: Trace["start"], path: string) {
  const [id, property] = path.split(".");
  const entity = program.instances.find(({ name }) => name === id)?.type;
  const type = program.entities
    .find(({ name }) => name === entity)!
    .properties.find(({ name }) => name === property)!.type;
  const value = state[id!]?.[property!];
  if (typeof value === "number") {
    const def =
      type.kind === "named"
        ? program.values.find(({ name }) => name === type.name)?.def
        : undefined;
    return def?.kind === "number" && def.unit !== undefined
      ? `${value} ${def.unit}`
      : value;
  }
  if (typeof value === "boolean") return value;
  if (value === undefined && type.kind === "set") return "{ }";
  if (value === undefined && type.kind === "named" && type.optional)
    return "none";
  return wording(value, program);
}

function verifyStep(
  map: SourceMap,
  story: SourceMap["scenarios"][number],
  index: number,
) {
  const step = story.steps[index]!;
  const hops = story.flow?.filter((hop) => hop.step === step.id) ?? [];
  expect(hops.flatMap((hop) => (hop.edge ? [hop.edge] : []))).toEqual(
    step.edges,
  );
  expect(hops.slice(0, -1).flatMap((hop) => hop.log)).toEqual([]);
  expect(hops.at(-1)?.log ?? []).toEqual(step.log);
  for (const hop of hops)
    if (hop.edge) {
      const edge = map.edges[hop.edge]!;
      expect(hop.node).toBe(edge.to);
      expect(hop.fail ?? false).toBe(!!map.nodes[edge.to]?.fail);
    }
}

function verifyPlayback(program: Program) {
  const traces = runAll(program);
  const map = SourceMapSchema.parse(toSourceMap(program, traces));
  validateReferences(map);
  for (const [i, trace] of traces.entries()) {
    const story = map.scenarios[i]!;
    const offset = story.steps.length - trace.steps.length;
    const flow = story.flow ?? [];
    for (const name of story.variables ?? [])
      expect(flow[0]?.set?.[name]).toEqual(
        expectedValue(program, trace.start, name),
      );
    for (const [index] of story.steps.entries()) {
      verifyStep(map, story, index);
      const state = trace.steps[index - offset]?.state ?? trace.start;
      for (const row of variableRows(story, stepSpan(story, index)))
        expect(
          row.value,
          `${trace.scenario}, step ${index + 1}: ${row.name}`,
        ).toEqual(expectedValue(program, state, row.name));
    }
  }
  return map;
}

for (const file of readdirSync("examples/dsl/corpus").filter((f) =>
  f.endsWith(".cmp"),
))
  test(`${file} plays all arrows and shows the interpreter state after every step`, () => {
    verifyPlayback(loadProgram(`examples/dsl/corpus/${file}`, read));
  });

test("generated assignments and selections agree with playback", () => {
  fc.assert(
    fc.property(
      fc.array(fc.integer({ min: 0, max: 99 }), { minLength: 1, maxLength: 8 }),
      fc.constantFrom("", "show burner1.ready, burner1.heat", "show none"),
      (changes, show) => {
        const source = `
value Temperature = number 0..99 unit "°C"
entity Burner { heat: Temperature = 0 ready: boolean = false }
op adjust(b: Burner, next: Temperature) {
  effect b.heat := next
  effect b.ready := next > 0
}
burner1: Burner
scenario "Heat" {
  view interaction
  ${show}
  ${changes.map((value, i) => `step "Check ${i}": adjust(burner1, ${value})`).join("\n")}
}`;
        const map = verifyPlayback(programFromSource(source));
        if (show === "show none")
          expect(map.scenarios[0]?.variables).toBeUndefined();
        if (show.startsWith("show burner"))
          expect(map.scenarios[0]?.variables).toEqual([
            "burner1.ready",
            "burner1.heat",
          ]);
      },
    ),
    { numRuns: 60 },
  );
});

test("imported looks can be replaced and unused outlines are omitted", () => {
  const files = new Map([
    [
      "model.cmp",
      "entity Thing { ready: boolean = false }\nlook Thing icon user",
    ],
    [
      "main.cmp",
      `use "model.cmp"
      icon custom "M0 0L2 2"
      icon unused "M0 0L3 3"
      look Thing icon custom shape diamond
      thing: Thing
      op setUp(t: Thing) { effect t.ready := true }
      scenario "Ready" { step "Set up": setUp(thing) }`,
    ],
  ]);
  const map = verifyPlayback(
    loadProgram("main.cmp", (file) => files.get(file)!),
  );
  expect(map.kinds).toEqual({
    Thing: { label: "Thing", icon: "custom", shape: "diamond" },
  });
  expect(map.icons).toEqual({ custom: { path: "M0 0L2 2" } });
  expect(map.nodes.thing?.kind).toBe("Thing");
});

test("presentation words still work as existing identifiers", () => {
  const source = `
entity look { shape: boolean = false icon: boolean = false }
op show(color: look) { effect color.shape := true }
icon: look
color: look
shape: look
visible: look
scenario "Names" {
  view states visible
  step "Run": show(visible)
}`;
  const text = print(parse(source));
  expect(print(parse(text))).toBe(text);
  verifyPlayback(programFromSource(text));
});

test("the table, step text and log agree on implicit values", () => {
  const map = verifyPlayback(
    programFromSource(`
value Mark = tagged | clear
entity Tray {}
entity Sample { inside: Tray? marks: set of Mark count: number }
sample: Sample
tray: Tray
op load(s: Sample, t: Tray) {
  effect s.inside := t
  effect s.marks := {tagged}
  effect s.count := 1
}
scenario "Load" { step "Put away": load(sample, tray) }
`),
  );
  const story = map.scenarios[0]!;
  expect(story.flow?.[0]?.set).toEqual({
    "sample.inside": "none",
    "sample.marks": "{ }",
    "sample.count": "unset",
  });
  const changes = [
    "sample.inside: none → tray",
    "sample.marks: { } → { tagged }",
    "sample.count: unset → 1",
  ];
  expect(story.steps[0]?.log).toEqual(changes);
  expect(story.flow?.at(-1)?.log).toEqual(changes);
  for (const line of changes) expect(story.steps[0]?.text).toContain(line);
});
