import { expect, test } from "vitest";
import { isDslError } from "../../src/dsl/errors.js";
import { runAll } from "../../src/dsl/interpreter.js";
import { programFromSource } from "../../src/dsl/program.js";

const boxes = (op: string, step: string, start = "") => `
entity Box { size: number = 1  copy: number = 0  constructor: number = 0  next: Box? }
entity Pointer { to: Box = t }
t: Box
u: Box
p: Pointer
op change${op}
scenario "Boxes" {
  start { ${start} }
  step "Change": change${step}
}
`;

function failure(source: string) {
  try {
    runAll(programFromSource(source, "boxes.cmp"));
  } catch (error) {
    if (isDslError(error)) return error;
    throw error;
  }
  return undefined;
}

const steps = (...step: Parameters<typeof boxes>) =>
  runAll(programFromSource(boxes(...step)))[0]!;

test.each([
  [
    "two values",
    "(b: Box) { effect b.size := 1  b.size := 2 }",
    "(t)",
    "b.size",
  ],
  [
    "equal values",
    "(b: Box) { effect b.size := 2  b.size := 2 }",
    "(t)",
    "b.size",
  ],
  [
    "two effects",
    "(b: Box) { effect b.size := 1  effect b.size := 2 }",
    "(t)",
    "b.size",
  ],
  [
    "the present value",
    "(b: Box) { effect b.size := 1  b.size := b.size }",
    "(t)",
    "b.size",
  ],
  [
    "one instance as two parameters",
    "(a: Box, b: Box) { effect a.size := 1  b.size := 2 }",
    "(t, t)",
    "a.size and b.size",
  ],
  [
    "the performer as a parameter",
    "(b: Box) by me: Box { effect b.size := 1  me.size := 2 }",
    "(t) by t",
    "b.size and me.size",
  ],
  [
    "the instance's own name",
    "(b: Box) { effect b.size := 1  t.size := 2 }",
    "(t)",
    "b.size and t.size",
  ],
  [
    "a link",
    "(b: Box, q: Pointer) { effect b.size := 1  q.to.size := 2 }",
    "(t, p)",
    "b.size and q.to.size",
  ],
  [
    "the chosen outcome",
    "(b: Box) { effect b.size := 1  outcome ok { effect b.size := 2 } }",
    "(t) outcome ok",
    "b.size",
  ],
  [
    "an automatic outcome",
    "(b: Box) { effect b.size := 1  outcome ok when b.size == 1 { effect b.size := 2 } }",
    "(t)",
    "b.size",
  ],
])("a step cannot set a property twice: %s", (_, op, step, written) => {
  const error = failure(boxes(op, step));
  expect(error?.code).toBe("double-assignment");
  expect(error?.message).toBe(
    `boxes.cmp:10:3: scenario "Boxes", step "Change": t.size is set twice in one step (${written})`,
  );
  expect(error?.fix).toBe("keep one value");
});

test("written names are left out when they say nothing new", () => {
  const op = "() { effect t.constructor := 1  t.constructor := 2 }";
  expect(failure(boxes(op, "()"))?.message).toMatch(
    /: t\.constructor is set twice in one step$/,
  );
});

test.each([
  [
    "other instances",
    "(a: Box, b: Box) { effect a.size := 5  b.size := 6 }",
    "(t, u)",
  ],
  [
    "other properties",
    "(b: Box) { effect b.size := 5  b.constructor := 6 }",
    "(t)",
  ],
  [
    "an outcome that was not chosen",
    "(b: Box) { effect b.size := 5  outcome ok  outcome bad { effect b.size := 6 } }",
    "(t) outcome ok",
  ],
])("a step may set each property once: %s", (_, op, step) => {
  expect(steps(op, step).steps[0]!.state.t!.size).toBe(5);
});

test("a link that the step moves still leads to the old instance", () => {
  const op = "(q: Pointer) { effect q.to := u  q.to.size := 5  u.size := 6 }";
  const { state } = steps(op, "(p)").steps[0]!;
  expect([state.t!.size, state.u!.size]).toEqual([5, 6]);
});

test("every step counts on its own", () => {
  const source = boxes("(b: Box) { effect b.size := b.size + 1 }", "(t)");
  const twice = source.replace(/ {2}(step .*)/, "  repeat 2 { $1 }");
  const [trace] = runAll(programFromSource(twice));
  expect(trace!.steps.map(({ state }) => state.t!.size)).toEqual([2, 3]);
});

const starts = (...lines: string[]) => `
entity Box { size: number = 1  copy: number = 0  next: Box? }
entity Pointer { to: Box = t }
t: Box
p: Pointer
scenario "Boxes" {
  start {
${lines.map((line) => `    ${line}\n`).join("")}  }
}
`;

test.each([
  ["two values", ["t.size = 5", "t.copy = 1", "t.size = 6"], 10, ""],
  ["equal values", ["t.size = 5", "t.size = 5"], 9, ""],
  ["three values", ["t.size = 5", "t.size = 6", "t.size = 7"], 9, ""],
  ["a link", ["t.size = 5", "p.to.size = 6"], 9, " (t.size and p.to.size)"],
])("start cannot set a property twice: %s", (_, lines, line, written) => {
  const error = failure(starts(...lines));
  expect(error?.code).toBe("double-assignment");
  expect(error?.message).toBe(
    `boxes.cmp:${line}:5: scenario "Boxes": t.size is set twice in one start${written}`,
  );
  expect(error?.fix).toBe("keep one value");
});

test("start may replace a default value", () => {
  const [trace] = runAll(programFromSource(starts("t.size = 5")));
  expect(trace!.start.t).toEqual({ size: 5, copy: 0 });
});

test("mistakes that were reported before keep their message", () => {
  const code = (...lines: string[]) => failure(starts(...lines))?.code;
  expect(code("t.size = 5", "t.size = t.copy", "t.copy = 1")).toBe(
    "invalid-start",
  );
  expect(code("t.size = 5", "t.size = t.next.size")).toBe("unset-value");
  const op = "(b: Box) { effect b.size := 1  b.size := b.next.size }";
  expect(failure(boxes(op, "(t)"))?.code).toBe("unset-value");
});

test("a rule is checked only when each property has one value", () => {
  const rule = "rule small = t.size < 5\n";
  const op = "(b: Box) { effect b.size := 1  b.size := 9 }";
  expect(failure(rule + boxes(op, "(t)"))?.code).toBe("double-assignment");
  expect(failure(rule + starts("t.size = 1", "t.size = 9"))?.code).toBe(
    "double-assignment",
  );
});
