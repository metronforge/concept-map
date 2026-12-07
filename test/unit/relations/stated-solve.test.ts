import { expect, test } from "vitest";
import { placeStated } from "../../../src/layout/relations/stated-solve.js";
import type { StatedInput } from "../../../src/layout/relations/stated-solve.js";
import type { StatedRelation } from "../../../src/layout/problem.js";

type Box = [number, number, number, number];
const input = (
  boxes: Record<string, Box>,
  extra: Partial<StatedInput> = {},
): StatedInput => ({
  boxes,
  direction: "down",
  lanes: [],
  pins: [],
  sameRank: [],
  rankGap: 64,
  crossGap: 32,
  ...extra,
});
const hint = (h: object, i = 0) =>
  ({
    strength: "required",
    origin: "stated",
    path: `layout.hints[${i}]`,
    ...h,
  }) as StatedRelation;
// One rank: a, b, c left to right, b nearer to a than the midpoint.
const rank: Record<string, Box> = {
  a: [0, 0, 40, 20],
  b: [80, 0, 40, 20],
  c: [240, 0, 40, 20],
};

test("a midpoint moves only the middle box, onto the exact grid", () => {
  const out = placeStated(input(rank), [
    hint({
      kind: "between",
      node: "b",
      of: ["a", "c"],
      at: [1, 2],
      axes: ["x"],
    }),
  ]);
  expect(out).toEqual({
    status: "placed",
    boxes: { a: rank.a, b: [120, 0, 40, 20], c: rank.c },
  });
});

test("a satisfied relation leaves the drawing unchanged", () => {
  const out = placeStated(input(rank), [
    hint({ kind: "align", nodes: ["a", "b", "c"], same: "y", anchor: "start" }),
    hint(
      {
        kind: "relation",
        node: "b",
        side: "right",
        of: "a",
        gap: 32,
        exact: false,
      },
      1,
    ),
  ]);
  expect(out).toEqual({ status: "placed", boxes: rank });
});

test("required pins and an authored relation contradict with a certificate", () => {
  const out = placeStated(
    input(rank, {
      pins: [
        { node: "a", at: [20, 10], path: "layout.hints[1]" },
        { node: "b", at: [100, 10], path: "layout.hints[2]" },
      ],
    }),
    [
      hint({
        kind: "relation",
        node: "b",
        side: "left",
        of: "a",
        exact: false,
      }),
    ],
  );
  expect(out.status).toBe("contradiction");
  if (out.status !== "contradiction") return;
  expect(out.paths.sort()).toEqual([
    "layout.hints[0]",
    "layout.hints[1]",
    "layout.hints[2]",
  ]);
  expect(out.certificate.axis).toBe("x");
  expect(out.certificate.rows.every((r) => r.origin !== "engine")).toBe(true);
});

test("an engine order that blocks one axis is resolved on the other", () => {
  const out = placeStated(input(rank), [
    hint({ kind: "relation", node: "a", side: "right", of: "c", exact: false }),
  ]);
  expect(out.status).toBe("placed");
  if (out.status !== "placed") return;
  expect(out.boxes.a[0]).toBeGreaterThanOrEqual(280 + 32);
});

test("a conflict with the engine drawing on both axes is a branch conflict", () => {
  const out = placeStated(
    input(
      { a: [0, 0, 40, 20], c: [100, 0, 40, 20], d: [148, 0, 40, 20] },
      {
        pins: [
          { node: "c", at: [120, 10], path: "layout.hints[1]" },
          { node: "d", at: [168, 10], path: "layout.hints[2]" },
        ],
        sameRank: [
          { nodes: ["a", "c"], path: "layout.hints[3]", strength: "required" },
        ],
      },
    ),
    [
      hint({
        kind: "relation",
        node: "a",
        side: "right",
        of: "c",
        gap: 0,
        exact: true,
      }),
    ],
  );
  expect(out.status).toBe("branch");
});

test("a midpoint between pins an odd number of ticks apart has a grid contradiction", () => {
  const out = placeStated(
    input(
      { a: [0, 0, 40, 20], b: [80, 0, 40, 20], c: [256 + 1 / 64, 0, 40, 20] },
      {
        pins: [
          { node: "a", at: [20, 10], path: "layout.hints[1]" },
          { node: "c", at: [276 + 1 / 64, 10], path: "layout.hints[2]" },
        ],
      },
    ),
    [
      hint({
        kind: "between",
        node: "b",
        of: ["a", "c"],
        at: [1, 2],
        axes: ["x"],
      }),
    ],
  );
  expect(out).toMatchObject({ status: "grid", axis: "x" });
});

test("equal spacing evens the gaps of a row", () => {
  const out = placeStated(input({ ...rank, d: [400, 0, 40, 20] }), [
    hint({ kind: "equalSpacing", nodes: ["a", "b", "c", "d"], axis: "x" }),
  ]);
  expect(out.status).toBe("placed");
  if (out.status !== "placed") return;
  const b = out.boxes;
  const gaps = ["a", "b", "c"].map(
    (id, k) => b["bcd"[k]][0] - b[id][0] - b[id][2],
  );
  expect(new Set(gaps).size).toBe(1);
  expect(gaps[0]).toBeGreaterThanOrEqual(32);
  expect(b.a).toEqual(rank.a);
});
