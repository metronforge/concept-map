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

test.each([false, true])(
  "authored contradiction replays on the full original scope, lanes=%s",
  async (lanes) => {
    const verify = vi.spyOn(proof, "verify");
    try {
      await expect(
        layout(incompatibleGaps(lanes), engine),
      ).rejects.toMatchObject({
        kind: "stated-relations",
        data: {
          status: "contradiction",
          paths: expect.arrayContaining(["layout.hints[0]", "layout.hints[1]"]),
        },
      });
      const call = verify.mock.calls.find(
        ([expected, candidate]) =>
          expected.proposition === "empty" &&
          (candidate as { rule?: string }).rule === "linear",
      );
      expect(call).toBeDefined();
      const [expected, candidate] = call!;
      expect(expected.scope.model.space.coordinates).toHaveLength(6);
      expect(expected.scope.branch.kind).toBe("true");
      expect(expected.scope.selection.kind).toBe("true");
      expect(
        expected.scope.model.ledger.groups.some(
          ({ id }) => id === "declared-lane-order",
        ),
      ).toBe(lanes);
      if (lanes) {
        const { terms } = candidate as {
          terms: readonly { occurrence: { origin: string } }[];
        };
        expect(terms.length).toBeGreaterThan(0);
        expect(
          terms.every(({ occurrence }) =>
            occurrence.origin.startsWith("layout.hints["),
          ),
        ).toBe(true);
      }
      expect(candidate).toMatchObject({ scope: expected.scope });
    } finally {
      verify.mockRestore();
    }
  },
);

test.each([false, true])(
  "a refused original replay cannot become a contradiction, lanes=%s",
  async (lanes) => {
    const original = proof.verify;
    const verify = vi
      .spyOn(proof, "verify")
      .mockImplementation((expected, candidate, budget) =>
        expected.proposition === "empty"
          ? { kind: "rejected" }
          : original(expected, candidate, budget),
      );
    try {
      await expect(
        layout(incompatibleGaps(lanes), engine),
      ).rejects.toMatchObject({
        kind: "stated-relations",
        data: { status: "undecided" },
      });
      expect(
        verify.mock.calls.some(
          ([expected]) => expected.proposition === "empty",
        ),
      ).toBe(true);
    } finally {
      verify.mockRestore();
    }
  },
);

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
