import { expect, test } from "vitest";
import fc from "fast-check";
import { placeStated } from "../../../src/layout/relations/stated-solve.js";
import type { StatedInput } from "../../../src/layout/relations/stated-solve.js";
import { statedRelationVerdict } from "../../../src/layout/stages/relation-check.js";
import type { StatedRelation } from "../../../src/layout/problem.js";
import type { ResolvedMap } from "../../../src/schema.js";

type Box = [number, number, number, number];
const base = (boxes: Record<string, Box>): StatedInput => ({
  boxes,
  direction: "down",
  lanes: [],
  pins: [],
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
const holds = (h: StatedRelation, boxes: Record<string, Box>) =>
  statedRelationVerdict(
    h,
    { direction: "down" } as ResolvedMap,
    {
      nodes: Object.fromEntries(
        Object.entries(boxes).map(([id, box]) => [id, { box }]),
      ),
    } as unknown as ResolvedMap,
  ).holds;
const ids = ["a", "b", "c", "d"];

// A target row on the grid; the engine proposes a perturbed copy.
const scene = fc
  .record({
    widths: fc.array(fc.integer({ min: 640, max: 6400 }), {
      minLength: 4,
      maxLength: 4,
    }),
    gaps: fc.array(fc.integer({ min: 2048, max: 6400 }), {
      minLength: 3,
      maxLength: 3,
    }),
    shifts: fc.array(fc.integer({ min: -1024, max: 1024 }), {
      minLength: 4,
      maxLength: 4,
    }),
    lift: fc.array(fc.integer({ min: 0, max: 640 }), {
      minLength: 4,
      maxLength: 4,
    }),
  })
  .map(({ widths, gaps, shifts, lift }) => {
    let x = 0;
    const target: Record<string, Box> = {};
    const engine: Record<string, Box> = {};
    ids.forEach((id, i) => {
      target[id] = [x / 64, 0, widths[i] / 64, 20];
      engine[id] = [
        (x + shifts[i] * (i ? 1 : 0)) / 64,
        lift[i] / 64,
        widths[i] / 64,
        20,
      ];
      x += widths[i] + (gaps[i] ?? 0);
    });
    return { target, engine, gaps };
  });

test("hints read off a grid drawing are placed and hold from a perturbed start", () => {
  fc.assert(
    fc.property(scene, ({ target, engine, gaps }) => {
      const hints = [
        hint({ kind: "align", nodes: ids, same: "y", anchor: "start" }, 0),
        ...ids.slice(1).map((id, i) =>
          hint(
            {
              kind: "relation",
              node: id,
              side: "right",
              of: ids[i],
              gap: gaps[i] / 64,
              exact: true,
            },
            i + 1,
          ),
        ),
      ];
      for (const h of hints) expect(holds(h, target)).toBe(true);
      const out = placeStated(base(engine), hints);
      expect(out.status).toBe("placed");
      if (out.status !== "placed") return;
      for (const h of hints)
        expect(holds(h, out.boxes as Record<string, Box>)).toBe(true);
    }),
    { numRuns: 40 },
  );
});

test("swapping between endpoints with k for n - k places the same drawing", () => {
  fc.assert(
    fc.property(scene, fc.integer({ min: 1, max: 7 }), ({ engine }, k) => {
      const one = placeStated(base(engine), [
        hint(
          {
            kind: "between",
            node: "b",
            of: ["a", "d"],
            at: [k, 8],
            axes: ["x"],
          },
          0,
        ),
      ]);
      const two = placeStated(base(engine), [
        hint(
          {
            kind: "between",
            node: "b",
            of: ["d", "a"],
            at: [8 - k, 8],
            axes: ["x"],
          },
          0,
        ),
      ]);
      expect(two).toEqual(one);
    }),
    { numRuns: 30 },
  );
});

test("a right of b and b left of a place the same drawing", () => {
  fc.assert(
    fc.property(scene, fc.integer({ min: 0, max: 64 }), ({ engine }, gap) => {
      const one = placeStated(base(engine), [
        hint(
          {
            kind: "relation",
            node: "d",
            side: "right",
            of: "a",
            gap,
            exact: true,
          },
          0,
        ),
      ]);
      const two = placeStated(base(engine), [
        hint(
          {
            kind: "relation",
            node: "a",
            side: "left",
            of: "d",
            gap,
            exact: true,
          },
          0,
        ),
      ]);
      expect(one.status).toBe(two.status);
      if (one.status === "placed" && two.status === "placed")
        for (const h of [
          hint(
            {
              kind: "relation",
              node: "d",
              side: "right",
              of: "a",
              gap,
              exact: true,
            },
            0,
          ),
        ]) {
          expect(holds(h, one.boxes as Record<string, Box>)).toBe(true);
          expect(holds(h, two.boxes as Record<string, Box>)).toBe(true);
        }
    }),
    { numRuns: 30 },
  );
});

test("a grid translation of the engine drawing translates the result", () => {
  fc.assert(
    fc.property(
      scene,
      fc.integer({ min: -6400, max: 6400 }),
      ({ engine }, dx) => {
        const hints = [
          hint(
            {
              kind: "between",
              node: "b",
              of: ["a", "c"],
              at: [1, 2],
              axes: ["x"],
            },
            0,
          ),
        ];
        const moved = Object.fromEntries(
          Object.entries(engine).map(([id, b]) => [
            id,
            [b[0] + dx / 64, b[1], b[2], b[3]] as Box,
          ]),
        );
        const one = placeStated(base(engine), hints);
        const two = placeStated(base(moved), hints);
        expect(two.status).toBe(one.status);
        if (one.status !== "placed" || two.status !== "placed") return;
        for (const id of ids)
          expect(two.boxes[id][0]).toBe(one.boxes[id][0] + dx / 64);
      },
    ),
    { numRuns: 30 },
  );
});
