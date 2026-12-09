import { expect, test, vi } from "vitest";
import type { LayoutEngine } from "../../../src/layout/types.js";
import { exactSource } from "./exact-source-fixture.js";

const seen = vi.hoisted(() => ({
  legacy: 0,
  scope: [] as number[],
  reject: false,
}));

vi.mock("../../../src/layout/math/proof.js", async (load) => {
  const actual =
    await load<typeof import("../../../src/layout/math/proof.js")>();
  return {
    ...actual,
    verify(...args: Parameters<typeof actual.verify>) {
      seen.scope.push(args[0].scope.model.space.coordinates.length);
      return seen.reject ? { kind: "rejected" } : actual.verify(...args);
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
  const baseline = await layout(source(), proposal(), { measureLabel });
  const start = seen.legacy;
  const checked = await layout(source(), proposal());
  expect(seen.legacy - start).toBe(0);
  expect(seen.scope).toEqual([6]);
  expect(checked).toEqual(baseline);
});

test("verification rejection or changed engine dimensions leaves the established reply", async () => {
  const { layout, measureLabel } = await import("../../../src/layout/index.js");
  const attempts = seen.scope.length;
  const start = seen.legacy;
  seen.reject = true;
  try {
    expect(await layout(source(), proposal())).toEqual(
      await layout(source(), proposal(), { measureLabel }),
    );
  } finally {
    seen.reject = false;
  }
  expect(seen.legacy - start).toBe(2);
  expect(seen.scope.length - attempts).toBe(1);
  const before = seen.scope.length;
  const rerun = seen.legacy;
  expect(await layout(source(), proposal(true))).toEqual(
    await layout(source(), proposal(true), { measureLabel }),
  );
  expect(seen.legacy - rerun).toBe(2);
  expect(seen.scope.length).toBe(before);
});
