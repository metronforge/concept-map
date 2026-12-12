import { expect, test } from "vitest";
import fc from "fast-check";
import { statedRows } from "../../../src/layout/relations/stated-rows.js";
import type { StatedRow } from "../../../src/layout/relations/stated-rows.js";
import type { StatedRelation } from "../../../src/layout/problem.js";

// Positions and sizes in ticks; rows must measure the same geometry as check().
const ids = ["a", "b", "c", "d"];
const drawing = fc.record({
  x: fc.array(fc.integer({ min: -5000, max: 5000 }), {
    minLength: 4,
    maxLength: 4,
  }),
  y: fc.array(fc.integer({ min: -5000, max: 5000 }), {
    minLength: 4,
    maxLength: 4,
  }),
  w: fc.array(fc.integer({ min: 1, max: 4000 }), {
    minLength: 4,
    maxLength: 4,
  }),
  h: fc.array(fc.integer({ min: 1, max: 4000 }), {
    minLength: 4,
    maxLength: 4,
  }),
});
type Drawing = { x: number[]; y: number[]; w: number[]; h: number[] };
const sizes = (d: Drawing) =>
  new Map(ids.map((id, i) => [id, [d.w[i] / 64, d.h[i] / 64] as const]));
const pos = (d: Drawing, axis: "x" | "y", id: string) =>
  d[axis][ids.indexOf(id)];
const len = (d: Drawing, axis: "x" | "y", id: string) =>
  (axis === "x" ? d.w : d.h)[ids.indexOf(id)];
/** Signed slack of a row in ticks: left side minus right side. */
function slack(row: StatedRow, d: Drawing): number {
  const axis = row.origin.axis;
  if (row.kind === "difference") {
    const r = row.relation;
    return (
      pos(d, axis, r.to) -
      pos(d, axis, r.from) -
      (r.size ? len(d, axis, r.size) : 0) -
      r.gap * 64
    );
  }
  return (
    row.row.terms.reduce(
      (sum, t) => sum + Number(t.coefficient) * pos(d, axis, t.variable),
      0,
    ) - Number(row.row.constant)
  );
}
const hint = <T extends StatedRelation>(
  h: Omit<T, "origin" | "path" | "strength">,
) =>
  ({
    ...h,
    origin: "stated",
    path: "layout.hints[0]",
    strength: "required",
  }) as T;
const gapOf = (axis: "x" | "y") => (axis === "x" ? 32 : 64);
const centre = (d: Drawing, axis: "x" | "y", id: string) =>
  pos(d, axis, id) + len(d, axis, id) / 2;

test("relation rows measure the facing-edge gap minus the stated gap", () => {
  fc.assert(
    fc.property(
      drawing,
      fc.constantFrom("right", "left", "above", "below"),
      (d, side) => {
        const [row] = statedRows(
          hint({
            kind: "relation",
            node: "a",
            side,
            of: "b",
            gap: 3,
            exact: false,
          }),
          sizes(d),
          gapOf,
        );
        const axis = side === "right" || side === "left" ? "x" : "y";
        const facing =
          side === "right" || side === "below"
            ? pos(d, axis, "a") - pos(d, axis, "b") - len(d, axis, "b")
            : pos(d, axis, "b") - pos(d, axis, "a") - len(d, axis, "a");
        expect(slack(row, d)).toBe(facing - 3 * 64);
      },
    ),
  );
});

test("align rows are the anchor difference, doubled only for half ticks", () => {
  fc.assert(
    fc.property(
      drawing,
      fc.constantFrom("x", "y"),
      fc.constantFrom("start", "centre", "end"),
      (d, same, anchor) => {
        const rows = statedRows(
          hint({ kind: "align", nodes: ["a", "b", "c"], same, anchor }),
          sizes(d),
          gapOf,
        );
        const at = (id: string) =>
          pos(d, same, id) +
          (anchor === "start"
            ? 0
            : anchor === "end"
              ? len(d, same, id)
              : len(d, same, id) / 2);
        // An even anchor offset is a difference in whole ticks; an odd one
        // keeps the doubled row so the half-tick centre stays exact.
        expect(rows.map((r) => slack(r, d))).toEqual(
          ["b", "c"].map((id, i) =>
            rows[i]!.kind === "difference"
              ? at(id) - at("a")
              : 2 * (at(id) - at("a")),
          ),
        );
        expect(rows.map((r) => r.kind)).toEqual(
          ["b", "c"].map((id) =>
            Number.isInteger(at(id) - at("a")) ? "difference" : "linear",
          ),
        );
      },
    ),
  );
});

test("between rows are 2n times the centre deviation on each stated axis", () => {
  fc.assert(
    fc.property(
      drawing,
      fc
        .integer({ min: 2, max: 64 })
        .chain((n) =>
          fc.tuple(fc.integer({ min: 1, max: n - 1 }), fc.constant(n)),
        ),
      fc.constantFrom<("x" | "y")[]>(["x"], ["y"], ["x", "y"]),
      (d, at, axes) => {
        const [k, n] = at;
        const rows = statedRows(
          hint({ kind: "between", node: "a", of: ["b", "c"], at, axes }),
          sizes(d),
          gapOf,
        );
        expect(rows.map((r) => r.origin.axis)).toEqual(axes);
        for (const row of rows) {
          const axis = row.origin.axis;
          // 2n (c_a - target), kept exact by multiplying out the division.
          expect(slack(row, d)).toBe(
            2 * n * centre(d, axis, "a") -
              2 * (n - k) * centre(d, axis, "b") -
              2 * k * centre(d, axis, "c"),
          );
        }
      },
    ),
  );
});

test("equal spacing rows compare neighbouring facing gaps", () => {
  fc.assert(
    fc.property(drawing, fc.constantFrom("x", "y"), (d, axis) => {
      const rows = statedRows(
        hint({ kind: "equalSpacing", nodes: ids, axis }),
        sizes(d),
        gapOf,
      );
      const gaps = ids
        .slice(1)
        .map(
          (id, i) =>
            pos(d, axis, id) - pos(d, axis, ids[i]) - len(d, axis, ids[i]),
        );
      const minimum = rows.filter((r) => r.origin.role === "spacing-minimum");
      const equal = rows.filter((r) => r.origin.role === "spacing");
      expect(minimum.map((r) => slack(r, d))).toEqual(
        gaps.map((g) => g - gapOf(axis) * 64),
      );
      expect(equal.map((r) => slack(r, d))).toEqual([
        gaps[0] - gaps[1],
        gaps[1] - gaps[2],
      ]);
    }),
  );
});

test("every row names its hint, axis and authored origin", () => {
  const rows = statedRows(
    hint({
      kind: "between",
      node: "a",
      of: ["b", "c"],
      at: [1, 2],
      axes: ["x", "y"],
    }),
    new Map(ids.map((id) => [id, [1, 1] as const])),
    gapOf,
  );
  expect(rows.map((r) => r.origin)).toEqual([
    {
      path: "layout.hints[0]",
      axis: "x",
      role: "between",
      origin: "authored",
      tier: "authored",
      strength: "required",
    },
    {
      path: "layout.hints[0]",
      axis: "y",
      role: "between",
      origin: "authored",
      tier: "authored",
      strength: "required",
    },
  ]);
});
