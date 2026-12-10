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
