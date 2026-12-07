import { expect, test } from "vitest";
import { placeStated } from "../../../src/layout/relations/stated-solve.js";
import type { StatedInput } from "../../../src/layout/relations/stated-solve.js";
import { checkStatedCertificate } from "../../../src/layout/relations/stated-certificate.js";
import { statedRelationVerdict } from "../../../src/layout/stages/relation-check.js";
import type { StatedRelation } from "../../../src/layout/problem.js";
import type { ResolvedMap } from "../../../src/schema.js";

// Controls from the review of the format: the exact grid model and the
// drawing check are different statements, and the tests say which is which.
type Box = [number, number, number, number];
const W = 64; // 4096 ticks
const far = 16385 / 64; // an odd number of ticks from the origin
const input = (
  boxes: Record<string, Box>,
  pins: StatedInput["pins"],
): StatedInput => ({
  boxes,
  direction: "down",
  lanes: [],
  pins,
  sameRank: [],
  rankGap: 64,
  crossGap: 32,
});
const hint = (h: object, i: number) =>
  ({
    strength: "required",
    origin: "stated",
    path: `layout.hints[${i}]`,
    ...h,
  }) as StatedRelation;
const verdict = (h: StatedRelation, boxes: Record<string, Box>) =>
  statedRelationVerdict(
    h,
    { direction: "down" } as ResolvedMap,
    {
      nodes: Object.fromEntries(
        Object.entries(boxes).map(([id, box]) => [id, { box }]),
      ),
    } as unknown as ResolvedMap,
  ).holds;
const pins: StatedInput["pins"] = [
  { node: "a", at: [W / 2, 10], path: "layout.hints[8]" },
  { node: "c", at: [far + W / 2, 10], path: "layout.hints[9]" },
];
const boxes: Record<string, Box> = {
  a: [0, 0, W, 20],
  b: [100, 100, W, 20],
  c: [far, 0, W, 20],
};

test("C1: a midpoint between pins an odd number of ticks apart has a grid contradiction", () => {
  const between = hint(
    { kind: "between", node: "b", of: ["a", "c"], at: [1, 2], axes: ["x"] },
    0,
  );
  expect(placeStated(input(boxes, pins), [between])).toMatchObject({
    status: "grid",
    axis: "x",
  });
  // The drawing with the midpoint rounded down still passes check().
  expect(verdict(between, { ...boxes, b: [8192 / 64, 100, W, 20] })).toBe(true);
});

test("C2: an exact contradiction is about the grid model, not about check()", () => {
  const d: Box = [8192 / 64, 300, W, 20];
  const hints = [
    hint(
      { kind: "between", node: "b", of: ["a", "c"], at: [1, 2], axes: ["x"] },
      0,
    ),
    hint({ kind: "align", nodes: ["d", "b"], same: "x", anchor: "start" }, 1),
  ];
  const all = input({ ...boxes, d }, [
    ...pins,
    { node: "d", at: [8192 / 64 + W / 2, 310], path: "layout.hints[7]" },
  ]);
  const out = placeStated(all, hints);
  expect(out.status).toBe("contradiction");
  if (out.status !== "contradiction") return;
  expect(checkStatedCertificate(all, hints, out.certificate)).toBe(true);
  const drawn = { ...boxes, d, b: [8192 / 64, 100, W, 20] as Box };
  expect(hints.map((h) => verdict(h, drawn))).toEqual([true, true]);
});

test("C3: equal spacing between pinned ends has no grid point, yet passes check()", () => {
  const spacing = hint(
    { kind: "equalSpacing", nodes: ["a", "b", "c"], axis: "x" },
    0,
  );
  expect(placeStated(input(boxes, pins), [spacing]).status).toBe("grid");
  const drawn = { ...boxes, b: [8192 / 64, 0, W, 20] as Box };
  expect(verdict(spacing, drawn)).toBe(true); // gaps differ by one tick
  const worse = { ...boxes, b: [8191 / 64, 0, W, 20] as Box };
  expect(verdict(spacing, worse)).toBe(false); // three ticks apart
});

test("mutations of a drawing break exactly the hint they touch", () => {
  const hints = [
    hint(
      {
        kind: "relation",
        node: "b",
        side: "right",
        of: "a",
        gap: 32,
        exact: true,
      },
      0,
    ),
    hint({ kind: "align", nodes: ["a", "b"], same: "y" }, 1),
  ];
  const good: Record<string, Box> = { a: [0, 0, W, 20], b: [W + 32, 0, W, 20] };
  expect(hints.map((h) => verdict(h, good))).toEqual([true, true]);
  const moved = { ...good, b: [W + 32, 1 / 32, W, 20] as Box };
  expect(hints.map((h) => verdict(h, moved))).toEqual([true, false]);
  const shifted = { ...good, b: [W + 32 + 1 / 32, 0, W, 20] as Box };
  expect(hints.map((h) => verdict(h, shifted))).toEqual([false, true]);
});
