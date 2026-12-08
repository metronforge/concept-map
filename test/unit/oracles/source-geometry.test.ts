import { expect, test } from "vitest";
import {
  attachmentBox,
  separated,
  sourceHolds,
  type Box,
  type GeometryHint,
} from "./source-geometry";

const boxes = {
  a: [0n, 0n, 10n, 8n],
  b: [16n, 1n, 6n, 6n],
  c: [28n, 2n, 10n, 4n],
} satisfies Record<string, Box>;

const hints: readonly GeometryHint[] = [
  { kind: "relation", node: "a", of: "b", side: "left", gap: 6n, exact: true },
  { kind: "align", nodes: ["a", "b", "c"], same: "y", anchor: "centre" },
  {
    kind: "between",
    node: "b",
    of: ["a", "c"],
    at: [1n, 2n],
    axes: ["x", "y"],
  },
  { kind: "equalSpacing", nodes: ["a", "b", "c"], axis: "x", minimum: 6n },
];

test("unequal boxes satisfy four source hints in their declared coordinates", () => {
  expect(hints.map((hint) => sourceHolds(hint, boxes, "exact"))).toEqual([
    true,
    true,
    true,
    true,
  ]);
  const moved = { ...boxes, b: [17n, 2n, 6n, 6n] as const };
  expect(hints.map((hint) => sourceHolds(hint, moved, "exact"))).toEqual([
    false,
    false,
    false,
    false,
  ]);
  expect(hints.map((hint) => sourceHolds(hint, moved, "hand-drawing"))).toEqual(
    [true, true, true, true],
  );
});

test("occupied geometry can fail although both attachment boxes are unchanged", () => {
  expect(separated(boxes.a, boxes.b, 0n)).toBe(true);
  expect(separated([0n, 0n, 17n, 8n], boxes.b, 0n)).toBe(false);
  expect(sourceHolds(hints[0], boxes, "exact")).toBe(true);
});

test("numeric half-ticks are converted exactly and other fractions are rejected", () => {
  expect(attachmentBox([-1 / 128, 0, 1, 2])).toEqual([-1n, 0n, 128n, 256n]);
  expect(() => attachmentBox([1 / 256, 0, 1, 2])).toThrow(/half-tick/);
});
