import { expect, test } from "vitest";
import { placeStated } from "../../../src/layout/relations/stated-solve.js";
import type { StatedInput } from "../../../src/layout/relations/stated-solve.js";
import type { StatedRelation } from "../../../src/layout/problem.js";
import { selectRelations } from "../../../src/layout/relation-selection.js";
import { StatedRelationsError } from "../../../src/layout/stated-errors.js";
import { checkStatedCertificate } from "../../../src/layout/relations/stated-certificate.js";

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

test("a grid conflict on the first axis does not hide a rational certificate on the other", () => {
  const scene: StatedInput = {
    ...input,
    boxes: {
      a: [0, 0, 64, 20],
      b: [100, 100, 64, 20],
      c: [256, 16385 / 64, 64, 20],
    },
    pins: [
      { node: "a", at: [32, 10], path: "pin-a" },
      { node: "c", at: [288, 16385 / 64 + 10], path: "pin-c" },
    ],
    sameRank: [],
  };
  const accepted: StatedRelation[] = [
    {
      kind: "between",
      node: "b",
      of: ["a", "c"],
      at: [1, 2],
      axes: ["y"],
      path: "middle",
      strength: "required",
      origin: "stated",
    },
    {
      kind: "align",
      nodes: ["a", "c"],
      same: "x",
      anchor: "start",
      path: "align",
      strength: "required",
      origin: "stated",
    },
  ];
  const result = placeStated(scene, accepted);
  expect(result.status).toBe("contradiction");
  if (result.status !== "contradiction") return;
  expect(checkStatedCertificate(scene, accepted, result.certificate)).toBe(
    true,
  );
});

// The recorded off-grid midpoint must reach the public boundary with source
// support, while its preferred variant must roll back without rejecting a map.
test("a required off-grid midpoint reports source paths without a public proof", () => {
  let error: unknown;
  try {
    selectRelations(input, [hints[1]]);
  } catch (caught) {
    error = caught;
  }
  expect(error).toBeInstanceOf(StatedRelationsError);
  if (!(error instanceof StatedRelationsError)) return;
  expect(error.data.status).toBe("grid");
  expect(error.data.paths.toSorted()).toEqual([
    "layout.hints[1]",
    "layout.hints[4]",
    "layout.hints[5]",
  ]);
  expect(error.message).toContain("1/64 grid");
  expect(error.data.certificate).toBeUndefined();
});

test("a preferred off-grid midpoint is dropped as a checked preference conflict", () => {
  const result = selectRelations(input, [
    { ...hints[1], strength: "preferred" },
  ]);
  expect(result.accepted).toEqual([]);
  expect(result.boxes).toEqual(input.boxes);
  expect(result.unsupported).toMatchObject([
    {
      path: "layout.hints[1]",
      reason: "contradiction",
      conflicts: expect.arrayContaining([
        "layout.hints[1]",
        "layout.hints[4]",
        "layout.hints[5]",
      ]),
    },
  ]);
});

test.each([0, 2_000])(
  "an engine conflict preserves a source grid contradiction with %i search nodes",
  (maxNodes) => {
    // The source midpoint is at 550 + 1/128: rationally feasible, off grid.
    // Its equality certificate proves impossibility without a grid search.
    expect(placeStated({ ...input, maxNodes }, hints)).toMatchObject({
      status: "grid",
      axis: "x",
      paths: expect.arrayContaining([
        "layout.hints[1]",
        "layout.hints[4]",
        "layout.hints[5]",
      ]),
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

// Rounding in the placement state needs no grid search, so even a zero
// search budget finds the source grid point and reports the branch.
test.each([
  [0, "branch"],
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
