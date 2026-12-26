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
    "rule covered = flx\nfalsehood: Thing\nentity Thing {}",
    "unknown-name",
    undefined,
  ],
  ["entity Box { count: numbr }", "unknown-type", "number"],
  ["entity Box { ready: boolena }", "unknown-type", "boolean"],
  ["entity Box { message: txet }", "unknown-type", "text"],
  ["rule ready = fasle", "unknown-name", "false"],
  ["rule ready = ture", "unknown-name", "true"],
  ["rule ready = nnoe", "unknown-name", "none"],
  [
    'entity Box { level: number }\nbox: Box\nscenario "Read" { show bxo.level }',
    "unknown-property",
    "box.level",
  ],
  [
    'entity Box { level: number }\nbox: Box\nscenario "Read" { show box.levle }',
    "unknown-property",
    "box.level",
  ],
  [
    'entity Box { level: number }\nbox: Box\nscenario "Read" { show bxo.levle }',
    "unknown-property",
    "box.level",
  ],
  ["entity Box {}\nlook Box icon broswer", "invalid-appearance", "browser"],
  [
    'entity Box {}\nicon beacon "M0 0L5 5"\nlook Box icon beaocn',
    "invalid-appearance",
    "beacon",
  ],
  ["entity Box {}\nlook Box shape daimond", "invalid-appearance", "diamond"],
  ['op go()\narrow go "Go" line dashe', "invalid-appearance", "dashed"],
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

test.each([
  [
    'scenario "S" {\n  view states order\n  sart {\n  }\n}',
    '3:8: unexpected "{"',
    "start",
  ],
  [
    "op go(o: Order) {\n  effect o.x := 1\n  effecct o.x := 1\n}",
    '3:11: unexpected "o"',
    "effect",
  ],
  [
    "op go(o: Order) {\n  outcome pass when true\n  effect o.x := 1\n  outome retry when false\n}",
    '4:10: unexpected "retry"',
    "outcome",
  ],
  [
    'entity Order {}\n  sart: Order "Order" {',
    '2:23: unexpected "{"',
    undefined,
  ],
])(
  "keeps the diagnostic position after a clause name in %s",
  (source, message, expected) => {
    try {
      programFromSource(source);
      expect.unreachable();
    } catch (error) {
      if (!isDslError(error)) throw error;
      expect(error.kind).toBe("syntax");
      expect(error.message).toContain(message);
      expect(error.fix).toBe(
        expected ? `did you mean "${expected}"?` : undefined,
      );
    }
  },
);
