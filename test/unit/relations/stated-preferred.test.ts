import { expect, test, vi } from "vitest";
import * as statedSolve from "../../../src/layout/relations/stated-solve.js";
import { placeStated } from "../../../src/layout/relations/stated-solve.js";
import type { StatedInput } from "../../../src/layout/relations/stated-solve.js";
import type { StatedRelation } from "../../../src/layout/problem.js";
import { checkStatedCertificate } from "../../../src/layout/relations/stated-certificate.js";
import { selectRelations } from "../../../src/layout/relation-selection.js";

const input: StatedInput = {
  boxes: { a: [0, 0, 40, 20], b: [80, 80, 40, 20] },
  direction: "down",
  lanes: [],
  pins: [
    { node: "a", at: [20, 10], path: "layout.hints[1]" },
    { node: "b", at: [100, 90], path: "layout.hints[2]" },
  ],
  sameRank: [],
  rankGap: 64,
  crossGap: 32,
};
const align: StatedRelation = {
  kind: "align",
  nodes: ["a", "b"],
  same: "x",
  anchor: "start",
  strength: "required",
  origin: "stated",
  path: "layout.hints[0]",
};

// A conditional grid conflict used to exhaust the subject's search and drop
// this preference. Its new certificate must not move previously untouched ends.
test("a grid certificate does not move endpoints to rescue a dropped preference", () => {
  const scene: StatedInput = {
    ...input,
    boxes: {
      a: [0, 0, 64, 20],
      b: [100, 100, 64, 20],
      c: [16385 / 64, 0, 64, 20],
    },
    pins: [],
  };
  const result = selectRelations(scene, [
    {
      kind: "between",
      node: "b",
      of: ["a", "c"],
      at: [1, 2],
      axes: ["x"],
      path: "layout.hints[0]",
      strength: "preferred",
      origin: "stated",
    },
  ]);
  expect(result.boxes).toEqual(scene.boxes);
  expect(result.accepted).toEqual([]);
  expect(result.unsupported).toMatchObject([{ path: "layout.hints[0]" }]);
});

test.each(["x", "y"] as const)(
  "a preferred alignment on %s cannot certify a source contradiction",
  (same) => {
    expect(
      placeStated(input, [{ ...align, same, strength: "preferred" }]),
    ).toMatchObject({ status: "branch", axis: same });
  },
);

test.each(["down", "right"] as const)(
  "a preferred same-rank group with direction %s is conditional",
  (direction) => {
    expect(
      placeStated(
        {
          ...input,
          direction,
          sameRank: [
            {
              nodes: ["a", "b"],
              path: "layout.hints[0]",
              strength: "preferred",
            },
          ],
        },
        [],
      ),
    ).toMatchObject({ status: "branch" });
  },
);

test("relabeling a source proof as preferred cannot make it a source certificate", () => {
  const out = placeStated(input, [align]);
  expect(out.status).toBe("contradiction");
  if (out.status !== "contradiction") return;
  expect(checkStatedCertificate(input, [align], out.certificate)).toBe(true);
  const cert = structuredClone(out.certificate);
  for (const row of cert.rows)
    if (row.path === align.path) row.strength = "preferred";
  expect(
    checkStatedCertificate(input, [{ ...align, strength: "preferred" }], cert),
  ).toBe(false);
});

test("route rollback restores both axes of the already selected prefix", () => {
  const scene: StatedInput = {
    ...input,
    pins: [],
    boxes: { ...input.boxes, c: [160, 160, 40, 20] },
  };
  const required = {
    ...align,
    kind: "relation",
    node: "b",
    of: "a",
    side: "below",
    gap: 64,
    exact: false,
  } as const;
  const rejected = {
    ...align,
    kind: "sameRank",
    strength: "preferred",
    path: "layout.hints[1]",
  } as const;
  const moveX = {
    ...align,
    strength: "preferred",
    path: "layout.hints[2]",
  } as const;
  const moveY = {
    ...moveX,
    nodes: ["b", "c"],
    same: "y",
    path: "layout.hints[3]",
  } satisfies StatedRelation;
  const base = selectRelations(scene, [required]).boxes;
  const prefix = selectRelations(scene, [required, moveX]).boxes;
  const calls = vi.spyOn(statedSolve, "placeStated");
  const choice = selectRelations(scene, [rejected, moveX, required, moveY]);
  expect(calls).toHaveBeenCalledTimes(4);
  expect(choice.unsupported.map(({ path }) => path)).toEqual([rejected.path]);
  expect(choice.boxes.b[1]).toBe(choice.boxes.c[1]);
  expect(prefix.b[1]).not.toBe(prefix.c[1]);
  expect(prefix.b[0]).not.toBe(base.b[0]);

  // A route adapter may modify its candidate copy. The checkpoint is owned.
  choice.boxes.b[0] = -200;
  expect(choice.rollback()?.path).toBe(moveY.path);
  expect(calls).toHaveBeenCalledTimes(4);
  expect(choice.boxes).toEqual(prefix);
  choice.boxes.b[0] = -100;
  expect(choice.rollback()?.path).toBe(moveX.path);
  expect(calls).toHaveBeenCalledTimes(5);
  expect(choice.boxes).toEqual(base);
  expect(choice.rollback()).toBeUndefined();
  expect(choice.accepted.map(({ path }) => path)).toEqual([required.path]);
  calls.mockRestore();
});
