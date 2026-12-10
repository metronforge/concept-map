import { expect, test, vi } from "vitest";
import { layout, check } from "../../../src/layout/index.js";
import * as lattice from "../../../src/layout/math/grid-lattice.js";
import * as admission from "../../../src/layout/math/grid-search.js";
import * as state from "../../../src/layout/relations/stated-solve.js";
import type { LayoutEngine } from "../../../src/layout/types.js";
import { exactSource } from "./exact-source-fixture.js";

const proposal: LayoutEngine = {
  async layout() {
    return {
      nodes: {
        a: [0, 0, 60, 36],
        m: [180, 140, 60, 36],
        z: [360, 280, 60, 36],
      },
      lanes: {},
      edges: {},
    };
  },
};

function preferred(equality = false) {
  const map = exactSource();
  const middle = map.layout!.hints[2]!;
  if (middle.kind !== "between") throw new TypeError("Missing midpoint");
  middle.axes = ["x"];
  map.layout!.hints.push(
    {
      kind: "relation",
      node: "m",
      of: "a",
      side: "right",
      gap: 32,
      exact: false,
      strength: "preferred",
    },
    {
      kind: "relation",
      node: "z",
      of: "m",
      side: "right",
      gap: equality ? 120 : 32,
      exact: equality,
      strength: "preferred",
    },
  );
  return map;
}

test.each([false, true])(
  "the accepted G layer drives live repeated stated trials (new equality=%s)",
  async (equality) => {
    const create = vi.spyOn(lattice, "deriveGrid");
    const lift = vi.spyOn(admission, "checkGridPoint");
    const legacy = vi.spyOn(state, "placeStated");
    try {
      const map = preferred(equality);
      const result = await layout(map, proposal);
      expect(result.nodes.m!.box).toEqual([180, 140, 60, 36]);
      expect(check(map, result).constraints.every(({ holds }) => holds)).toBe(
        true,
      );
      expect(create).toHaveBeenCalledTimes(equality ? 2 : 1);
      expect(legacy).toHaveBeenCalledTimes(equality ? 2 : 1);
      const [first, second] = lift.mock.calls;
      expect(first![0]).toBe(second![0]);
      expect(first![1]).not.toBe(second![1]);
      expect(first![1].model).toBe(second![1].model);
      expect(lift.mock.results[0]!.value).toMatchObject({ kind: "checked" });
      expect(lift.mock.results[1]!.value).toMatchObject({
        kind: equality ? "stale" : "checked",
      });
      if (equality) expect(create.mock.calls[1]![0]).toBe(second![1]);
    } finally {
      create.mockRestore();
      lift.mockRestore();
      legacy.mockRestore();
    }
  },
);

test("the non-singleton affine basis is reused to refute two distinct live selections", async () => {
  const affine = await import("../../../src/layout/math/affine-reduction.js");
  const checkProof = await import("../../../src/layout/math/proof.js");
  const reduce = vi.spyOn(affine, "reduceAffine");
  const rebound = vi.spyOn(affine, "rebindAffineSelection");
  const verify = vi.spyOn(checkProof, "verify");
  const legacy = vi.spyOn(state, "placeStated");
  try {
    const map = exactSource();
    const middle = map.layout!.hints[2]!;
    if (middle.kind !== "between") throw new TypeError("Missing midpoint");
    middle.axes = ["x"];
    map.layout!.hints.push(
      {
        kind: "relation",
        node: "m",
        of: "a",
        side: "below",
        gap: 16,
        exact: false,
        strength: "required",
      },
      {
        kind: "relation",
        node: "m",
        of: "a",
        side: "above",
        gap: 8,
        exact: false,
        strength: "preferred",
      },
      {
        kind: "relation",
        node: "a",
        of: "m",
        side: "below",
        gap: 12,
        exact: false,
        strength: "preferred",
      },
    );
    const engine: LayoutEngine = {
      async layout() {
        return {
          nodes: {
            a: [0, 0, 60, 36],
            m: [180, 20, 60, 36],
            z: [360, 280, 60, 36],
          },
          lanes: {},
          edges: {},
        };
      },
    };
    const result = await layout(map, engine);
    expect(
      result.nodes.m!.box[1] - result.nodes.a!.box[1],
    ).toBeGreaterThanOrEqual(52);
    expect(legacy).toHaveBeenCalledTimes(1);
    expect(reduce).toHaveBeenCalledTimes(1);
    expect(rebound).toHaveBeenCalledTimes(2);
    const [first, second] = rebound.mock.calls;
    expect(first![0]).toBe(second![0]);
    expect(first![0].kernel).toHaveLength(1);
    expect(first![1]).not.toBe(second![1]);
    for (const [call, args] of verify.mock.calls.entries()) {
      if (args[0].proposition !== "empty") continue;
      expect(args[0].scope.selection.kind).toBe("and");
      expect(verify.mock.results[call]!.value).toMatchObject({
        kind: "checked",
      });
    }
  } finally {
    reduce.mockRestore();
    rebound.mockRestore();
    verify.mockRestore();
    legacy.mockRestore();
  }
});

test("the optional preflight leaves an equality-implied conflict to scoped legacy replay", async () => {
  const affine = await import("../../../src/layout/math/affine-reduction.js");
  const reduce = vi.spyOn(affine, "reduceAffine");
  try {
    const map = preferred();
    map.layout!.hints.splice(3, 2, {
      kind: "relation",
      node: "m",
      of: "a",
      side: "right",
      gap: 130,
      exact: false,
      strength: "preferred",
    });
    // Two endpoint pins and the midpoint fix m.x − a.x = 180. This
    // selection requires ≥ 60 + 130 and has no opposing inequality.
    const dropped: [string, string | undefined][] = [];
    const result = await layout(map, proposal, {
      onUnsupportedHints: (hints) =>
        dropped.push(
          ...hints.map(({ path, reason }): [string, string | undefined] => [
            path,
            reason,
          ]),
        ),
    });
    expect(result.nodes.m!.box[0] - result.nodes.a!.box[0]).toBe(180);
    expect(dropped).toEqual([["layout.hints[3]", "contradiction"]]);
    expect(reduce).not.toHaveBeenCalled();
  } finally {
    reduce.mockRestore();
  }
});
