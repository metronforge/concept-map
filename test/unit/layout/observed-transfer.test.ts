import { expect, test, vi } from "vitest";
import { measuredSourceProblem } from "../../../src/layout/build-problem.js";
import { measureLabel } from "../../../src/layout/measure.js";
import { createInvocation } from "../../../src/layout/math/invocation.js";
import {
  observeLiveSource,
  takeObservedMeasurement,
} from "../../../src/layout/shadow/observed-measurement.js";
import { openMeasuredPlacement } from "../../../src/layout/shadow/request.js";
import { exactSource } from "./exact-source-fixture.js";

function captured() {
  const source = exactSource();
  const measurer = { name: "custom", measure: measureLabel };
  const observer = observeLiveSource();
  const problem = measuredSourceProblem(
    source,
    measurer,
    true,
    30,
    observer.observe,
  );
  const sample = takeObservedMeasurement(source, problem, measurer)!;
  expect(sample).toBeDefined();
  const open = (value: typeof sample = sample, model = problem) =>
    openMeasuredPlacement(
      source,
      model,
      measurer,
      createInvocation().invocation,
      "stated",
      undefined,
      value,
    );
  return { problem, sample, open, observer };
}
test("genuine failed first transfer closes storage", () => {
  const { problem, open, sample, observer } = captured();
  const spent = sample.budget.snapshot().settledSpent.allocatedSlots;
  expect(spent).toBeGreaterThan(0);
  expect(() => open(sample, { ...problem })).toThrow(TypeError);
  expect(sample.budget.snapshot()).toMatchObject({
    closed: true,
    storage: { live: 0 },
    settledSpent: { allocatedSlots: spent },
  });
  observer.release();
});
test("copied token cannot terminate a legitimate outstanding handoff", () => {
  const { open, sample, observer } = captured();
  expect(() => open({ ...sample })).toThrow(TypeError);
  expect(sample.budget.snapshot().closed).toBe(false);
  const issued = open();
  observer.release();
  expect(issued.budget.snapshot().closed).toBe(false);
  issued.release();
});
test("reusing a spent token cannot terminate its legitimate owner", () => {
  const { open, observer } = captured();
  const issued = open();
  observer.release();
  expect(issued.budget.snapshot().closed).toBe(false);
  expect(() => open()).toThrow(TypeError);
  expect(issued.budget.snapshot().closed).toBe(false);
  issued.release();
});

test("an unissued token is rejected before any property read", () => {
  const { open, sample, observer } = captured();
  const read = vi.fn(() => observer.release());
  const impostor = {
    ...sample,
    get budget() {
      read();
      return sample.budget;
    },
  };
  try {
    expect(() => open(impostor)).toThrow(TypeError);
    expect(read).not.toHaveBeenCalled();
    const issued = open();
    issued.release();
  } finally {
    observer.release();
  }
});

test("checking genuine attachments cannot reenter ownership transfer", () => {
  const { open, problem, sample, observer } = captured();
  const node = problem.nodes[0]!;
  const width = node.width;
  const reenter = vi.fn(() => expect(() => open(sample)).toThrow(TypeError));
  Object.defineProperty(node, "width", {
    get() {
      reenter();
      return width;
    },
  });
  try {
    const issued = open();
    expect(reenter).toHaveBeenCalled();
    expect(issued.budget.snapshot().closed).toBe(false);
    issued.release();
  } finally {
    observer.release();
  }
});
