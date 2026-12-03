import { expect, test } from "vitest";
import { placeStated } from "../../../src/layout/relations/stated-solve.js";
import type { StatedInput } from "../../../src/layout/relations/stated-solve.js";
import type { StatedRelation } from "../../../src/layout/problem.js";

// a must sit immediately after c, where engine order leaves too little room
// before pinned d. Independently, b must be halfway between e and f.
const input: StatedInput = {
  boxes: {
    a: [0, 0, 40, 20],
    c: [100, 0, 40, 20],
    d: [148, 0, 40, 20],
    b: [550, 200, 40, 20],
    e: [500, 100, 40, 20],
    f: [600 + 1 / 64, 100, 40, 20],
  },
  direction: "down",
  lanes: [],
  pins: [
    { node: "c", at: [120, 10], path: "layout.hints[2]" },
    { node: "d", at: [168, 10], path: "layout.hints[3]" },
    { node: "e", at: [520, 110], path: "layout.hints[4]" },
    { node: "f", at: [620 + 1 / 64, 110], path: "layout.hints[5]" },
  ],
  sameRank: [
    { nodes: ["a", "c"], path: "layout.hints[6]", strength: "required" },
  ],
  rankGap: 64,
  crossGap: 32,
};
const hints: StatedRelation[] = [
  {
    kind: "relation",
    node: "a",
    side: "right",
    of: "c",
    gap: 0,
    exact: true,
    strength: "required",
    origin: "stated",
    path: "layout.hints[0]",
  },
  {
    kind: "between",
    node: "b",
    of: ["e", "f"],
    at: [1, 2],
    axes: ["x"],
    strength: "required",
    origin: "stated",
    path: "layout.hints[1]",
  },
];

test.each([0, 2_000])(
  "an engine conflict preserves source uncertainty with %i grid search nodes",
  (maxNodes) => {
    // The source midpoint is at 550 + 1/128: rationally feasible, off grid.
    // Even a certified engine conflict cannot turn that into source feasibility.
    expect(placeStated({ ...input, maxNodes }, hints)).toMatchObject({
      status: "undecided",
      axis: "x",
    });
  },
);

test("the same engine conflict is a branch when the source has a grid point", () => {
  const even: StatedInput = {
    ...input,
    boxes: { ...input.boxes, f: [600, 100, 40, 20] },
    pins: input.pins.map((p) =>
      p.node === "f" ? { ...p, at: [620, 110] } : p,
    ),
  };
  // a=140 and b=550 satisfy the source, despite the chosen engine order.
  expect(placeStated(even, hints)).toMatchObject({
    status: "branch",
    axis: "x",
  });
});

test.each([
  [0, "undecided"],
  [2_000, "branch"],
])(
  "a feasible source with %i grid search nodes reports %s",
  (maxNodes, status) => {
    const freeEnd: StatedInput = {
      ...input,
      boxes: { ...input.boxes, b: [550, 200, 40 + 1 / 64, 20] },
      pins: input.pins.filter((p) => p.node !== "f"),
      maxNodes: maxNodes as number,
    };
    // There is a source grid point: e=500, f=600+1/64, b=550.
    expect(placeStated(freeEnd, hints)).toMatchObject({ status, axis: "x" });
  },
);
