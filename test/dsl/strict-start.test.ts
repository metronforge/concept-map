import { expect, test } from "vitest";
import { isDslError } from "../../src/dsl/errors.js";
import { runAll } from "../../src/dsl/interpreter.js";
import { programFromSource } from "../../src/dsl/program.js";

const boxes = (...start: string[]) => `
entity Box { size: number = 1  copy: number = 0  bare: number  big: boolean = false  next: Box? }
define sizeOf(b: Box) = b.size
define nextSize(b: Box) = sizeOf(b.next)
a: Box
b: Box
c: Box
scenario "Boxes" {
  start {
${start.map((line) => `    ${line}\n`).join("")}  }
}
`;

function failure(...start: string[]) {
  try {
    runAll(programFromSource(boxes(...start), "boxes.cmp"));
  } catch (error) {
    if (isDslError(error)) return error;
    throw error;
  }
  return undefined;
}

const state = (...start: string[]) =>
  runAll(programFromSource(boxes(...start)))[0]!.start;

const reads = (line: number, value: string, read: string) =>
  `boxes.cmp:${line}:5: scenario "Boxes": ${value} reads ${read}, which the same start sets`;

test("a start value cannot read a property set on an earlier line", () => {
  const error = failure("a.size = 5", "a.copy = a.size");
  expect(error?.code).toBe("invalid-start");
  expect(error?.message).toBe(reads(11, "a.copy", "a.size"));
  expect(error?.fix).toBe("write the value itself instead of a.size");
});

test.each([
  ["a later line", ["a.copy = a.size", "a.size = 5"], 10, "a.copy", "a.size"],
  ["its own line", ["a.size = a.size + 1"], 10, "a.size", "a.size"],
  ["no default", ["a.bare = 5", "a.copy = a.bare"], 11, "a.copy", "a.bare"],
  ["a define", ["a.size = 5", "b.copy = sizeOf(a)"], 11, "b.copy", "a.size"],
  ["a condition", ["a.size = 5", "b.big = a.size > 3"], 11, "b.big", "a.size"],
  ["the link", ["a.next = b", "c.copy = a.next.size"], 11, "c.copy", "a.next"],
  [
    "the link in a define",
    ["a.next = b", "c.copy = nextSize(a)"],
    11,
    "c.copy",
    "a.next",
  ],
])(
  "a read of a property that start sets is found: %s",
  (_, start, line, value, read) => {
    const error = failure(...start);
    expect(error?.code).toBe("invalid-start");
    expect(error?.message).toBe(reads(line, value, read));
  },
);

// Links that already exist before start come from property defaults.
const linked = (value: string) => `
entity Box { size: number = 1  copy: number = 0 }
entity Pointer { to: Box = b }
define target(p: Pointer) = p.to.size
b: Box
c: Box
p: Pointer
scenario "Linked" { start { b.size = 5  c.copy = ${value} } }
`;

test.each(["p.to.size", "target(p)"])(
  "a read through an existing link names the property it reaches: %s",
  (value) => {
    expect(() => runAll(programFromSource(linked(value)))).toThrow(
      "c.copy reads b.size, which the same start sets",
    );
  },
);

test("a start value may read properties that start does not set", () => {
  expect(state("a.copy = b.size + 1", "a.size = 5").a).toMatchObject({
    size: 5,
    copy: 2,
  });
});

test("only what is evaluated counts as read", () => {
  expect(state("a.size = 5", "b.big = a.big and a.size > 3").b!.big).toBe(
    false,
  );
  expect(failure("a.size = 5", "b.big = a.big or a.size > 3")?.code).toBe(
    "invalid-start",
  );
});

test("other errors in start stay as they are", () => {
  expect(failure("a.copy = b.bare")?.message).toBe(
    'boxes.cmp:8:1: scenario "Boxes": b.bare is not set',
  );
  expect(failure("a.next = none", "a.next.size = 2")?.code).toBe(
    "invalid-type",
  );
});
