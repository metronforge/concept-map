import { expect, test } from "vitest";
import { targets } from "../../../src/layout/relations/axis-point.js";
import type { AxisSearch } from "../../../src/layout/relations/stated-relax.js";
import type { StatedInput } from "../../../src/layout/relations/stated-types.js";

const input: StatedInput = {
  boxes: { a: [0, 0, 100, 40], b: [200, 10, 100, 40] },
  direction: "down",
  lanes: [],
  pins: [],
  preferredPins: [{ node: "b", at: [250.5, 30] }],
  sameRank: [],
  rankGap: 64,
  crossGap: 32,
};
const search = (axis: "x" | "y") =>
  ({
    accepted: [],
    subjects: ["a"],
    deferrable: false,
    options: { input, boxes: input.boxes, axis },
  }) as unknown as AxisSearch;

test("a preferred pin outweighs the whole engine level of its axis", () => {
  const x = targets(search("x"));
  // Engine leading edges: the subject a costs 1, the other box 16.
  expect(x.slice(0, 2)).toEqual([
    { coordinate: "a", target: 0n, weight: 1n },
    { coordinate: "b", target: 200n * 64n, weight: 16n },
  ]);
  // The pin's leading edge, centre minus half the width, at 1 + 1 + 16.
  expect(x[2]).toEqual({
    coordinate: "b",
    target: 200n * 64n + 32n,
    weight: 18n,
  });
  expect(targets(search("y"))[2]).toEqual({
    coordinate: "b",
    target: 10n * 64n,
    weight: 18n,
  });
});
