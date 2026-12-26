import { expect, test } from "vitest";
import { DslModelError } from "../../src/dsl/errors.js";
import { runAll } from "../../src/dsl/interpreter.js";
import { loadProgram, programFromSource } from "../../src/dsl/program.js";

const model = `value Power = off | on
value Colour = red | green
value Level = number 0..9
entity Lamp {
  power: Power = off
  colour: Colour = red
  level: Level = 0
  name: text = "lamp"
  broken: boolean = false
  spare: Lamp?
  colours: set of Colour
}
entity Person {}
lamp: Lamp
second: Lamp
ann: Person
`;
const load = (text: string) => programFromSource(model + text, "lamp.cmp");
const line = model.split("\n").length;

// Nothing below is reached by a scenario: there is none.
test.each([
  [
    "define f() = ",
    "lamp.level and true",
    0,
    "lamp.level is not true or false",
  ],
  ["define f() = ", "not lamp.name", 4, "lamp.name is not true or false"],
  ["define f() = ", "-lamp.power", 1, "lamp.power is not a number"],
  ["define f() = ", "1 + lamp.broken", 4, "lamp.broken is not a number"],
  ["define f() = ", "lamp.level < green", 13, "green is not a number"],
  ["define f() = ", "lamp.power == red", 0, "lamp.power can never equal red"],
  ["define f() = ", "lamp != ann", 0, "lamp can never equal ann"],
  ["define f() = ", "lamp.name == 1", 0, "lamp.name can never equal 1"],
  ["define f() = ", "on in lamp.colours", 0, "on can never be in lamp.colours"],
  ["define f() = ", "red in lamp.colour", 7, "lamp.colour is not a set"],
  ["define f() = ", "lamp.weight > 1", 0, 'Lamp has no property "weight"'],
  ["define f() = ", "lamp.power.level", 0, "lamp.power is not an entity"],
  ["define f() = ", "lmap.level", 0, 'unknown name "lmap"'],
  ["define f() = ", "g(1)", 0, 'unknown function "g"'],
  ["define f() = ", "max(1, red)", 7, "red is not a number"],
  [
    "define f(l: Lamp) = ",
    "f(ann)",
    2,
    'argument "l" of f must be a Lamp, got ann',
  ],
  ["rule safe = ", "lamp.level", 0, "lamp.level is not true or false"],
  [
    "op go(l: Lamp) { requires ",
    "l.power }",
    0,
    "l.power is not true or false",
  ],
  [
    "op go(l: Lamp) { effect l.power := ",
    "red }",
    0,
    "l.power must be one of off | on, got red",
  ],
  [
    "op go(l: Lamp) { effect l.level := ",
    "l.name }",
    0,
    "l.level must be a number, got l.name",
  ],
  [
    "op go(l: Lamp) { effect l.spare := ",
    "ann }",
    0,
    "l.spare must be a Lamp, got ann",
  ],
  [
    "op go(l: Lamp) { effect l.colour := ",
    "none }",
    0,
    "l.colour cannot be none",
  ],
  [
    "op go(l: Lamp) { effect l.colours := ",
    "l.colours + on }",
    0,
    "an element of l.colours must be one of red | green, got on",
  ],
  [
    "op go() by p: Person { outcome done when ",
    "p.power }",
    0,
    'Person has no property "power"',
  ],
  [
    "entity Box { size: number = ",
    '"big" }',
    0,
    'Box.size must be a number, got "big"',
  ],
])("%s%s", (before, expression, offset, message) => {
  const column = before.length + offset + 1;
  const attempt = () => load(before + expression);
  expect(attempt).toThrow(DslModelError);
  expect(attempt).toThrow(`lamp.cmp:${line}:${column}: ${message}`);
});

test("names the scenario and the step, but the place of the expression", () => {
  const scenario = (step: string, end: string) =>
    `op go(l: Lamp) by p: Person\nscenario "Go" {\n  step "Turn": ${step}\n  end "Done" { lamp.broken or ${end} }\n}`;
  expect(() => load(scenario("go(ann) by ann", "true"))).toThrow(
    `lamp.cmp:${line + 2}:19: scenario "Go", step "Turn": argument "l" of go must be a Lamp, got ann`,
  );
  expect(() => load(scenario("go(lamp) by lamp", "true"))).toThrow(
    `lamp.cmp:${line + 2}:3: scenario "Go", step "Turn": performer of go must be a Person, got lamp`,
  );
  expect(() => load(scenario("go(lamp) by ann", "lamp.level"))).toThrow(
    `lamp.cmp:${line + 3}:31: scenario "Go": lamp.level is not true or false`,
  );
});

test("an error in an imported file names that file", () => {
  const files: Record<string, string> = {
    "main.cmp": 'use "shared.cmp"\nscenario "Main" {}',
    "shared.cmp": "define half() =\n  true / 2",
  };
  expect(() => loadProgram("main.cmp", (path) => files[path]!)).toThrow(
    "shared.cmp:2:3: true is not a number",
  );
});

test("accepts what may be right in some state", () => {
  const program = load(`define spareLevel(l: Lamp) = l.spare.level
define countdown(n: number) = n <= 0 or countdown(n - 1)
define endless() = endless() + 1
rule spares = lamp.spare == none or lamp.spare != second
op paint(l: Lamp, c: Colour) {
  requires l.colours == {} or c in l.colours - green or c in {}
  effect l.colours := l.colours + c + none
  effect l.spare := none
}
scenario "Paint" {
  start { lamp.colours = { red } }
  step "Paint it": paint(lamp, red)
  end "Painted" { countdown(3) and red in lamp.colours }
}`);
  expect(runAll(program)[0]?.end).toBe("Painted");
});

test("the program keeps its plain JSON", () => {
  const program = load("define f(l: Lamp) = l.level + 1");
  expect(JSON.parse(JSON.stringify(program))).toEqual(program);
  expect(JSON.stringify(program.defines[0]!.body)).not.toContain("offset");
});
