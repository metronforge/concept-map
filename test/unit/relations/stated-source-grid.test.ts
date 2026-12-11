import { expect, test } from "vitest";
import type { StatedRelation } from "../../../src/layout/problem.js";
import { solveAxis } from "../../../src/layout/relations/stated-axis.js";
import { statedRows } from "../../../src/layout/relations/stated-rows.js";
import { placeStated } from "../../../src/layout/relations/stated-solve.js";
import type {
  Box,
  StatedInput,
} from "../../../src/layout/relations/stated-types.js";

type Axis = "x" | "y";
const transpose = ([x, y, w, h]: Box): Box => [y, x, h, w];

function fixture(n: number, axis: Axis) {
  const boxes: Record<string, Box> = {
    a: [16, 32, 60, 36],
    b: [108, 32, 60, 36],
    m: [200, 32, 101, 36],
  };
  const input: StatedInput = {
    boxes:
      axis === "x"
        ? boxes
        : Object.fromEntries(
            Object.entries(boxes).map(([id, box]) => [id, transpose(box)]),
          ),
    direction: axis === "x" ? "down" : "right",
    lanes: [],
    sameRank: [],
    rankGap: 64,
    crossGap: 32,
    pins: [
      { node: "b", at: axis === "x" ? [700, 40] : [40, 700], path: "pin" },
    ],
  };
  const hint: StatedRelation = {
    kind: "between",
    node: "m",
    of: ["a", "b"],
    at: [1, n],
    axes: [axis],
    strength: "required",
    origin: "stated",
    path: "between",
  };
  return { input, hint };
}

function checkedBoxes(boxes: Record<string, Box>, axis: Axis, n: number) {
  const i = axis === "x" ? 0 : 1;
  const centre = (id: string) =>
    BigInt(boxes[id][i] * 128 + boxes[id][i + 2] * 64);
  expect(BigInt(n) * centre("m")).toBe(
    BigInt(n - 1) * centre("a") + centre("b"),
  );
  expect(centre("b")).toBe(700n * 128n);
  const b = boxes.b;
  expect(b[1 - i] + b[3 - i] / 2).toBe(40);
  const all = Object.values(boxes);
  for (const box of all)
    expect(box.every((v) => Number.isInteger(v * 64))).toBe(true);
  for (const [k, a] of all.entries())
    for (const b of all.slice(k + 1)) {
      expect(
        a[0] + a[2] <= b[0] ||
          b[0] + b[2] <= a[0] ||
          a[1] + a[3] <= b[1] ||
          b[1] + b[3] <= a[1],
      ).toBe(true);
    }
}

// Missing partition: all 1/n refusals in solver-state/integer-grid.
// This constructive oracle calls no solver: positive, separated boxes exist
// even if the drawing space required nonnegative coordinates.
test("every remaining denominator has an independent exact non-overlapping witness", () => {
  for (let n = 33; n <= 64; n++) {
    const boxes: Record<string, Box> = {
      a: [700 + n * 128 - 30, 22, 60, 36],
      b: [670, 22, 60, 36],
      m: [700 + (n - 1) * 128 - 50.5, 22, 101, 36],
    };
    checkedBoxes(boxes, "x", n);
    expect(
      Object.values(boxes)
        .flat()
        .every((v) => v >= 0),
    ).toBe(true);
  }
});

// Same missing partition: an engine anchor leaves a off the source lattice.
// The legacy search reported a branch here and needed a source retry; the
// placement state finds a grid point directly. Either way the point must
// satisfy the source equality exactly.
test.each(["x", "y"] as const)(
  "%s grid conflicts end at a checked grid point",
  (axis) => {
    const { input, hint } = fixture(33, axis);
    const sizes = new Map(
      Object.entries(input.boxes).map(([id, b]) => [id, [b[2], b[3]] as const]),
    );
    const outcome = solveAxis({
      accepted: [hint],
      subjects: ["m"],
      deferrable: true,
      options: {
        input,
        boxes: input.boxes,
        axis,
        engine: true,
        authored: statedRows(hint, sizes, () => 32),
        released: new Set(["b"]),
        deferred: new Set(),
      },
    });
    const i = axis === "x" ? 0 : 1;
    const at = (id: string) =>
      outcome.status === "placed"
        ? (outcome.positions.get(id) ?? input.boxes[id][i])
        : outcome.status === "branch"
          ? outcome.source!.get(id)!
          : NaN;
    expect(["placed", "branch"]).toContain(outcome.status);
    const centre = (id: string) =>
      BigInt(at(id) * 128 + input.boxes[id][i + 2] * 64);
    expect(33n * centre("m")).toBe(32n * centre("a") + centre("b"));
  },
);

// Same missing partition: unequal widths reverse the source point's leading
// edge order. Reversing the axis order lets the other axis separate the boxes.
test.each(["x", "y"] as const)(
  "%s source retries separate all remaining ratios",
  (axis) => {
    for (let n = 33; n <= 64; n++) {
      const { input, hint } = fixture(n, axis);
      const outcome = placeStated(input, [hint]);
      expect(outcome.status, `1/${n}`).toBe("placed");
      if (outcome.status !== "placed") throw new Error(outcome.status);
      checkedBoxes(outcome.boxes, axis, n);
    }
  },
);
