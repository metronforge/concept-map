import { expect, test, vi } from "vitest";
import { layout, check } from "../../../src/layout/index.js";
import * as intake from "../../../src/layout/stated-source-authority.js";
import * as proof from "../../../src/layout/math/proof.js";
import type { LayoutEngine } from "../../../src/layout/types.js";
import { exactSource } from "./exact-source-fixture.js";

test("custom natural and narrow placement freeze actual observations without reading the host twice", async () => {
  const source = exactSource(true);
  const facing = source.layout!.hints[3]!;
  if (facing.kind !== "relation") throw new Error("Expected facing hint");
  source.layout!.hints = [{ ...facing, exact: true }];
  let calls = 0;
  let phase = 0;
  const measured = {
    name: "observed custom host",
    measure(text: string, style: { fontSize: number }) {
      calls++;
      // The host may change metrics after engine entry without changing the
      // attachment observation already used to build this request.
      return {
        width: text ? style.fontSize * 3 + (phase % 2) * 2 : 0,
        height: style.fontSize,
      };
    },
  };
  const engine: LayoutEngine = {
    async layout({ nodes }) {
      const drawn = Object.fromEntries(
        nodes.map(({ id, width, height }, i) => [
          id,
          [i === 1 ? nodes[0]!.width + 32 : i * 200, 0, width, height],
        ]),
      );
      phase++;
      return { nodes: drawn, lanes: {}, edges: {} };
    },
  };
  const original = intake.prepareStatedSource;
  const seen: NonNullable<ReturnType<typeof original>>[] = [];
  const observations = vi
    .spyOn(intake, "prepareStatedSource")
    .mockImplementation((...args) => {
      const count = calls;
      const owner = original(...args);
      expect(calls).toBe(count);
      if (owner) seen.push(owner);
      return owner;
    });
  const verify = vi.spyOn(proof, "verify");
  try {
    const drawing = await layout(source, engine, {
      measureLabel: measured,
      widthEm: 24,
    });
    expect(phase).toBe(2);
    expect(seen).toHaveLength(2);
    const [natural, narrow] = seen;
    expect(natural!.compiled.measurement.widthEm).toBeUndefined();
    expect(narrow!.compiled.measurement.widthEm).toBe(24);
    expect(natural!.compiled.model).not.toBe(narrow!.compiled.model);
    expect(natural!.compiled.scope.domain).not.toBe(
      narrow!.compiled.scope.domain,
    );
    const old = natural!.compiled.measurement.nodes[0]!.attachment;
    const current = narrow!.compiled.measurement.nodes[0]!.attachment;
    expect(current[0]).toBeGreaterThan(old[0]);
    expect(drawing.nodes.a!.box.slice(2)).toEqual(current);
    expect(check(source, drawing).constraints.every(({ holds }) => holds)).toBe(
      true,
    );
    for (const authority of seen) {
      expect(authority.budget.snapshot()).toMatchObject({
        closed: true,
        storage: { live: 0 },
      });
      expect(
        verify.mock.calls.some(
          ([expected]) => expected.scope.model === authority.compiled.model,
        ),
      ).toBe(true);
    }
  } finally {
    observations.mockRestore();
    verify.mockRestore();
  }
});

test("an observed graph cannot be claimed by a substituted problem or twice", async () => {
  const { measuredSourceProblem } =
    await import("../../../src/layout/build-problem.js");
  const { measureLabel } = await import("../../../src/layout/measure.js");
  const { observeLiveSource } =
    await import("../../../src/layout/shadow/observed-measurement.js");
  const source = exactSource();
  const measurer = { name: "custom", measure: measureLabel };
  const observer = observeLiveSource();
  try {
    const raw = measuredSourceProblem(
      source,
      measurer,
      true,
      30,
      observer.observe,
    );
    const copied = { ...raw, constraints: [] };
    expect(
      intake.prepareStatedSource(source, copied, measurer),
    ).toBeUndefined();
    const issued = intake.prepareStatedSource(source, raw, measurer);
    expect(issued?.compiled.measurement.widthEm).toBe(30);
    expect(intake.prepareStatedSource(source, raw, measurer)).toBeUndefined();
    expect(issued).toBeDefined();
    const live = issued!.budget.snapshot();
    expect(live.closed).toBe(false);
    expect(live.storage.live).toBeGreaterThan(0);
    observer.release();
    observer.release();
    expect(issued!.budget.snapshot()).toEqual(live);
    issued!.release();
    issued!.release();
    expect(issued!.budget.snapshot()).toMatchObject({
      closed: true,
      storage: { live: 0 },
    });
  } finally {
    observer.release();
  }
});

test("a throwing host releases partially captured measurements before any engine call", async () => {
  const budgets = await import("../../../src/layout/math/budget.js");
  const { measureLabel } = await import("../../../src/layout/measure.js");
  const opened = vi.spyOn(budgets, "createBudget");
  const engine = { layout: vi.fn() };
  const source = exactSource();
  const failure = new Error("measurement failed after one successful capture");
  const measure = vi
    .fn(measureLabel)
    .mockImplementationOnce(measureLabel)
    .mockImplementationOnce(() => {
      throw failure;
    });
  try {
    await expect(
      layout(source, engine, { measureLabel: { name: "host", measure } }),
    ).rejects.toBe(failure);
    expect(measure).toHaveBeenCalledTimes(2);
    expect(engine.layout).not.toHaveBeenCalled();
    expect(opened).toHaveBeenCalledTimes(1);
    const retired = opened.mock.results[0]!.value.snapshot();
    expect(retired.closed).toBe(true);
    expect(retired.storage.live).toBe(0);
    expect(retired.storage.reserved).toBe(0);
    expect(retired.settledSpent.work).toBeGreaterThan(0);
    expect(retired.settledSpent.allocatedSlots).toBeGreaterThan(0);
  } finally {
    opened.mockRestore();
  }
});

test("discarding an unclaimed graph releases its observed storage exactly once", async () => {
  const { measuredSourceProblem } =
    await import("../../../src/layout/build-problem.js");
  const { measureLabel } = await import("../../../src/layout/measure.js");
  const { observeLiveSource } =
    await import("../../../src/layout/shadow/observed-measurement.js");
  const budgets = await import("../../../src/layout/math/budget.js");
  const opened = vi.spyOn(budgets, "createBudget");
  const source = exactSource();
  const measurer = { name: "custom", measure: measureLabel };
  const observer = observeLiveSource();
  try {
    const problem = measuredSourceProblem(
      source,
      measurer,
      true,
      30,
      observer.observe,
    );
    const budget = opened.mock.results[0]!.value;
    expect(budget.snapshot().storage.live).toBeGreaterThan(0);
    observer.release();
    const closed = budget.snapshot();
    expect(closed).toMatchObject({ closed: true, storage: { live: 0 } });
    expect(closed.settledSpent.allocatedSlots).toBeGreaterThan(0);
    observer.release();
    expect(budget.snapshot()).toEqual(closed);
    expect(
      intake.prepareStatedSource(source, problem, measurer),
    ).toBeUndefined();
  } finally {
    observer.release();
    opened.mockRestore();
  }
});
