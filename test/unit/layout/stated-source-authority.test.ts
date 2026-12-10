import { expect, test, vi } from "vitest";
import type { LayoutEngine } from "../../../src/layout/types.js";
import { exactSource } from "./exact-source-fixture.js";

const seen = vi.hoisted(() => ({
  legacy: 0,
  scope: [] as number[],
  reject: false,
  rejectAt: 0,
}));

vi.mock("../../../src/layout/math/proof.js", async (load) => {
  const actual =
    await load<typeof import("../../../src/layout/math/proof.js")>();
  return {
    ...actual,
    verify(...args: Parameters<typeof actual.verify>) {
      seen.scope.push(args[0].scope.model.space.coordinates.length);
      return seen.reject || seen.scope.length === seen.rejectAt
        ? { kind: "rejected" }
        : actual.verify(...args);
    },
  };
});

vi.mock("../../../src/layout/place-relations.js", async (load) => {
  const actual =
    await load<typeof import("../../../src/layout/place-relations.js")>();
  return {
    ...actual,
    placeRelations(...args: Parameters<typeof actual.placeRelations>) {
      seen.legacy++;
      return actual.placeRelations(...args);
    },
  };
});

function source() {
  const map = exactSource(false);
  const hint = map.layout!.hints[2]!;
  if (hint.kind !== "between") throw new Error("Expected a between hint");
  // One axis leaves a free original coordinate. The existing singleton
  // adapter cannot admit this source, but the real proposal is a member.
  hint.axes = ["x"];
  return map;
}

function proposal(widen = false): LayoutEngine {
  return {
    layout: async ({ nodes }) => ({
      nodes: Object.fromEntries(
        nodes.map(({ id, width, height }, i) => [
          id,
          [180 * i, 140 * i, width + (widen ? 12 : 0), height],
        ]),
      ),
      edges: {},
      lanes: {},
    }),
  };
}

test("verified full-source membership actually reuses the existing non-singleton proposal", async () => {
  const { layout, measureLabel } = await import("../../../src/layout/index.js");
  const baseline = await layout(source(), proposal(), {
    measureLabel: {
      get name() {
        return "font-table";
      },
      measure: measureLabel,
    },
  });
  const start = seen.legacy;
  const checked = await layout(source(), proposal());
  expect(seen.legacy - start).toBe(0);
  expect(seen.scope).toEqual([6]);
  expect(checked).toEqual(baseline);
});

test("verification rejection blocks an unchanged proposal only when source authority was issued", async () => {
  const { layout, measureLabel } = await import("../../../src/layout/index.js");
  const attempts = seen.scope.length;
  const start = seen.legacy;
  seen.reject = true;
  try {
    await expect(layout(source(), proposal())).rejects.toMatchObject({
      kind: "stated-relations",
      data: { status: "undecided", paths: [] },
    });
    const legacy = await layout(source(), proposal(), {
      measureLabel: {
        get name() {
          return "font-table";
        },
        measure: measureLabel,
      },
    });
    expect(legacy.nodes.a.box[2]).toBe(60);
  } finally {
    seen.reject = false;
  }
  expect(seen.legacy - start).toBe(2);
  expect(seen.scope.length - attempts).toBe(2);
  const before = seen.scope.length;
  const rerun = seen.legacy;
  const repaired = await layout(source(), proposal(true));
  expect(repaired.nodes.a.box[2]).toBe(60);
  await expect(
    layout(source(), proposal(true), {
      measureLabel: {
        get name() {
          return "font-table";
        },
        measure: measureLabel,
      },
    }),
  ).rejects.toMatchObject({
    kind: "stated-relations",
    data: { status: "undecided" },
  });
  expect(seen.legacy - rerun).toBe(2);
  expect(seen.scope.length - before).toBe(2);
});

test("a checked winning branch does not substitute for final original membership", async () => {
  const { layout } = await import("../../../src/layout/index.js");
  const start = seen.scope.length;
  seen.rejectAt = start + 2;
  try {
    await expect(layout(source(), proposal(true))).rejects.toMatchObject({
      kind: "stated-relations",
      data: { status: "undecided", paths: ["layout.hints[2]"] },
    });
  } finally {
    seen.rejectAt = 0;
  }
  expect(seen.scope.slice(start)).toEqual([6, 6]);
});

test("measured exact admission refuses structural copies, another profile and a closed request", async () => {
  const { exactSource } = await import("./exact-source-fixture.js");
  const { buildProblem } = await import("../../../src/layout/build-problem.js");
  const { fontTableMeasurer } = await import("../../../src/layout/measure.js");
  const { prepareStatedSource } =
    await import("../../../src/layout/stated-source-authority.js");
  const { prepareMeasuredExact } =
    await import("../../../src/layout/exact/placement.js");
  const { prepareMeasuredDifference } =
    await import("../../../src/layout/difference/placement.js");
  const source = exactSource();
  const attempt = prepareStatedSource(
    source,
    buildProblem(source, fontTableMeasurer.measure),
    fontTableMeasurer,
    "singleton",
  )!;
  expect(() => prepareMeasuredExact({ ...attempt.request })).toThrow(
    /live qualified/,
  );
  expect(() => prepareMeasuredDifference(attempt.request)).toThrow(
    /live qualified/,
  );
  expect(prepareMeasuredExact(attempt.request).kind).toBe("member");
  attempt.release();
  expect(() => prepareMeasuredExact(attempt.request)).toThrow(/live qualified/);
  expect(attempt.budget.snapshot().storage.live).toBe(0);
});

test("selection predicates are prepared on demand and held only by the live measured authority", async () => {
  const { buildProblem } = await import("../../../src/layout/build-problem.js");
  const { fontTableMeasurer } = await import("../../../src/layout/measure.js");
  const { prepareStatedSource } =
    await import("../../../src/layout/stated-source-authority.js");
  const source = exactSource(true);
  source.layout!.hints[3]!.strength = "preferred";
  const attempt = prepareStatedSource(
    source,
    buildProblem(source, fontTableMeasurer.measure),
    fontTableMeasurer,
  )!;
  const before = attempt.budget.snapshot();
  const selections = attempt.selections()!;
  expect(selections).toHaveLength(1);
  expect(selections[0]?.scope?.model).toBe(attempt.compiled.model);
  expect(selections[0]?.scope?.domain).toBe(attempt.compiled.scope.domain);
  const after = attempt.budget.snapshot();
  expect(after.storage.live).toBeGreaterThan(before.storage.live);
  expect(attempt.selections()).toBe(selections);
  expect(attempt.budget.snapshot()).toEqual(after);
  attempt.release();
  expect(attempt.selections()).toBeUndefined();
  expect(attempt.budget.snapshot().storage.live).toBe(0);
  expect(attempt.budget.snapshot().settledSpent).toEqual(after.settledSpent);

  const blocked = prepareStatedSource(
    source,
    buildProblem(source, fontTableMeasurer.measure),
    fontTableMeasurer,
  )!;
  const work = blocked.budget.snapshot().available.work;
  expect(blocked.budget.charge({ work }).kind).toBe("allowed");
  expect(blocked.compiled.preferred).toHaveLength(1);
  expect(blocked.selections()).toBeUndefined();
  blocked.release();
});
