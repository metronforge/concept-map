import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { toSourceMap } from "../../src/dsl/adapter.js";
import { DslModelError, DslScenarioError } from "../../src/dsl/errors.js";
import { runAll } from "../../src/dsl/interpreter.js";
import { parse } from "../../src/dsl/parser.js";
import { print } from "../../src/dsl/print/index.js";
import { loadProgram, programFromSource } from "../../src/dsl/program.js";

const kitchen = readFileSync("examples/dsl/corpus/kitchen.cmp", "utf8");
const rule = /^rule oneVesselPerBurner = .*\n\n/m;
const run = (source: string) =>
  runAll(programFromSource(source, "kitchen.cmp"));

test("Kitchen rules leave the map and trace byte-identical", () => {
  const program = programFromSource(kitchen);
  const before = programFromSource(kitchen.replace(rule, ""));
  expect(program.rules?.[0]?.name).toBe("oneVesselPerBurner");
  expect(Object.hasOwn(before, "rules")).toBe(false);
  const without = runAll(before);
  const withRules = runAll(program);
  expect(JSON.stringify(withRules)).toBe(JSON.stringify(without));
  expect(JSON.stringify(toSourceMap(program, withRules))).toBe(
    JSON.stringify(toSourceMap(before, without)),
  );
});

test("a rule failure identifies the start, observed values and declaration", () => {
  const source = kitchen.replace("fryer.on = burner2", "fryer.on = burner1");
  expect(() => run(source)).toThrow(DslScenarioError);
  expect(() => run(source)).toThrow(
    'kitchen.cmp:96:1: scenario "Dinner": rule broken at the start: oneVesselPerBurner (pan.on is burner1; fryer.on is burner1), declared at kitchen.cmp:94:1',
  );
});

test("a rule failure names the step that moved a vessel to an occupied burner", () => {
  const source = kitchen
    .replace(
      'scenario "Dinner"',
      'op movePan() { effect pan.on := burner2 }\n\nscenario "Dinner"',
    )
    .replace("  parallel {", '  step "Move the pan": movePan()\n  parallel {');
  expect(() => run(source)).toThrow(
    /kitchen\.cmp:111:3: scenario "Dinner", step "Move the pan": rule broken: oneVesselPerBurner \(pan.on is burner2; fryer.on is burner2\), declared at kitchen\.cmp:94:1/,
  );
});

test("checks after the common and outcome effects are both applied", () => {
  const source = `entity Vessel { free: boolean = true }
pan: Vessel
fryer: Vessel
rule alwaysOneFree = pan.free or fryer.free
op swap() {
  effect pan.free := false
  outcome moved { effect fryer.free := true }
}
scenario "Swap" {
  start { fryer.free = false }
  step "Swap": swap() outcome moved
}`;
  expect(run(source)[0]?.steps).toHaveLength(1);
});

test("loads imported rules in order and reports duplicate names at the later declaration", () => {
  const load = (last: string) =>
    loadProgram("main.cmp", (path) =>
      path === "main.cmp"
        ? `use "shared.cmp"\n${last}\nscenario "Main" {}`
        : "rule shared = false",
    );
  expect(() => runAll(load("rule local = false"))).toThrow(
    'main.cmp:3:1: scenario "Main": rule broken at the start: shared, declared at shared.cmp:1:1',
  );
  expect(() => load("rule shared = true")).toThrow(DslModelError);
  expect(() => load("rule shared = true")).toThrow(
    'main.cmp:2:1: rule "shared" is already declared at shared.cmp:1:1',
  );
});

test.each([
  ["1", "1 is not true or false"],
  ["missing", 'unknown name "missing"'],
])(
  "reports the type of %s at the expression, before the run",
  (body, message) => {
    const source = kitchen.replace(rule, `rule checked = ${body}\n\n`);
    expect(() => programFromSource(source, "kitchen.cmp")).toThrow(
      `kitchen.cmp:94:16: ${message}`,
    );
  },
);

test("a value that is none stays an ordinary fault of the run", () => {
  const source = kitchen
    .replace(rule, "rule checked = pan.on.heat != off\n\n")
    .replace("    pan.on = burner1\n", "");
  expect(() => run(source)).toThrow(
    "rule checked at the start: pan.on is none, so pan.on.heat has no value, declared at kitchen.cmp:94:1",
  );
});

test("rule can name an instance, property, parameter and lane", () => {
  const source = `entity Pan { rule: boolean = true }
rule: Pan
define safe(rule: Pan) = rule.rule

// keep before the declaration
rule guard = safe(rule) // keep after the declaration
rule also = rule.rule

op check(rule: Pan) { requires rule.rule }
scenario "Safe" { parallel { lane rule { step "Check": check(rule) } } }
`;
  const formatted = print(parse(source));
  expect(formatted).toContain(
    "// keep before the declaration\nrule guard = safe(rule) // keep after the declaration\nrule also = rule.rule",
  );
  expect(print(parse(formatted))).toBe(formatted);
  expect(runAll(programFromSource(formatted))[0]?.steps).toHaveLength(1);
});
