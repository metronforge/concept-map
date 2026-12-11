import { expect, test, vi } from "vitest";
import { layout } from "../../../src/layout/index.js";
import type { LayoutEngine } from "../../../src/layout/types.js";
import * as grid from "../../../src/layout/math/grid-obstruction.js";
import * as proof from "../../../src/layout/math/proof.js";
import { exactSource } from "./exact-source-fixture.js";

function incompatibleGaps(withLanes = false) {
  const source = exactSource(true);
  const hint = source.layout!.hints[3]!;
  if (hint.kind !== "relation") throw new Error("Expected a relation");
  source.layout!.hints = [
    { ...hint, exact: true },
    { ...hint, exact: true, gap: 33 },
  ];
  if (withLanes) {
    source.lanes = {
      first: { label: "Early", layer: "main" },
      last: { label: "Late", layer: "main" },
    };
    source.nodes.a!.lane = "first";
    source.nodes.m!.lane = "last";
    source.nodes.z!.lane = "last";
  }
  return source;
}

const engine: LayoutEngine = {
  async layout({ nodes, lanes }) {
    return {
      nodes: Object.fromEntries(
        nodes.map(({ id, width, height }, i) => [
          id,
          [120 * i, lanes.length && i ? 160 : 0, width, height],
        ]),
      ),
      edges: {},
      lanes: Object.fromEntries(
        lanes.map(({ id }, i) => [id, [-8, 160 * i - 8, 320, 64]]),
      ),
    };
  },
};

// ADR 0034: whether an authored contradiction belongs to the map is decided
// by the source rows alone in the placement state (source-exclusion tests);
// the replay of a proof on the issued scope is no longer consulted.

test("the original grid checker must replay the midpoint obstruction", async () => {
  const source = exactSource(false, true);
  const midpoint = source.layout!.hints[2]!;
  if (midpoint.kind !== "between") throw new Error("Expected midpoint");
  midpoint.axes = ["x"];
  // The midpoint has 23041/2 ticks on x, and is rationally feasible.
  const check = vi.spyOn(grid, "checkGridObstruction");
  try {
    await expect(layout(source, engine)).rejects.toMatchObject({
      data: { status: "grid" },
    });
    const [scope, terms] = check.mock.calls[0]!;
    expect(scope.domain.kind).toBe("grid");
    expect(scope.branch.kind).toBe("true");
    expect(terms).toHaveLength(3);
    check.mockReturnValue(false);
    await expect(layout(source, engine)).rejects.toMatchObject({
      data: { status: "undecided" },
    });
  } finally {
    check.mockRestore();
  }
});
