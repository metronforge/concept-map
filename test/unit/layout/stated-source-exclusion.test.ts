import { expect, test } from "vitest";
import { layout } from "../../../src/layout/index.js";
import type { LayoutEngine } from "../../../src/layout/types.js";
import { exactSource } from "./exact-source-fixture.js";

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

test("an off-grid midpoint is a grid obstruction of the source", async () => {
  const source = exactSource(false, true);
  const midpoint = source.layout!.hints[2]!;
  if (midpoint.kind !== "between") throw new Error("Expected midpoint");
  midpoint.axes = ["x"];
  // The midpoint has 23041/2 ticks on x, and is rationally feasible.
  await expect(layout(source, engine)).rejects.toMatchObject({
    data: { status: "grid" },
  });
});
