import { expect, test } from "vitest";
import { isDslError } from "../../src/dsl/errors.js";
import { runAll } from "../../src/dsl/interpreter.js";
import { programFromSource } from "../../src/dsl/program.js";
import { suggest } from "../../src/dsl/suggestions.js";

test.each([
  ['op go()\nscenario "Buy" { step "Go": goo() }', "unknown-operation", "go"],
  ["entity Worker {}\nworker: Wroker", "unknown-type", "Worker"],
  [
    "entity Box { level: number }\nbox: Box\nrule full = box.levle == 1",
    "unknown-property",
    "level",
  ],
  ["define check() = true\nrule valid = chceck()", "unknown-function", "check"],
  [
    'op go() { outcome ready }\nscenario "Go" { step "Go": go() outcome raedy }',
    "unknown-outcome",
    "ready",
  ],
  [
    "entity Actor {}\nworker: Actor\nplace wroker above worker",
    "unknown-instance",
    "worker",
  ],
  [
    "rule covered = flase\nfalsehood: Thing\nentity Thing {}",
    "unknown-name",
    undefined,
  ],
])(
  "suggests only a name available at the mistake in %j",
  (source, code, name) => {
    try {
      programFromSource(source);
      expect.unreachable();
    } catch (error) {
      if (!isDslError(error)) throw error;
      expect(error.code).toBe(code);
      expect(error.fix).toBe(name ? `did you mean "${name}"?` : undefined);
    }
  },
);

test("the edit distance allows adjacent swaps and rejects a tie or long edit", () => {
  expect(suggest("levle", ["level"])).toBe('did you mean "level"?');
  expect(suggest("cafeghi", ["abcfeghi"])).toBe('did you mean "abcfeghi"?');
  expect(suggest("cart", ["car", "cat"])).toBeUndefined();
  expect(suggest("x", ["y"])).toBeUndefined();
  expect(suggest("abcxxxx", ["abcdefg"])).toBeUndefined();
});

test.each([
  ["actor: Actor", 'add "by actor"'],
  ["one: Actor\ntwo: Actor", 'add "by" with an instance of type Actor'],
])("a missing performer has standalone advice for %j", (actors, fix) => {
  const model = programFromSource(
    `entity Actor {}\nop move() by a: Actor\n${actors}\nscenario "Go" { step "Move": move() }`,
  );
  try {
    runAll(model);
    expect.unreachable();
  } catch (error) {
    if (!isDslError(error)) throw error;
    expect(error.code).toBe("missing-performer");
    expect(error.message).toMatch(/move needs a performer$/);
    expect(error.fix).toBe(fix);
  }
});

test.each([
  [
    "arrow inspect line dashed",
    'unexpected "arrow", expected string literal or "outcome"',
  ],
  ["icon flame", 'unexpected "icon", expected string literal'],
])(
  "a contextual declaration names the missing text in %s",
  (source, message) => {
    expect(() => programFromSource(source)).toThrow(`<input>:1:1: ${message}`);
  },
);
