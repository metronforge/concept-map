import fc from "fast-check";
import { expect, test } from "vitest";
import { ResolvedMapSchema } from "../../../src/schema.js";
import { occupiedExtents } from "../../../src/layout/occupied-extent.js";
import { crossRelations } from "../../../src/layout/relations/cross.js";
import { solveRelations } from "../../../src/layout/relations/solve.js";
import { applyRelations } from "../../../src/layout/relations/apply.js";
import fixture from "../../fixtures/map.json" with { type: "json" };

// #264 missing partition: rectangles on separate ranks still have attached
// elements that overlap. Rectangle-only separation misses both these cases.
test.each(["callout", "visit"])(
  "cross placement separates %s extents without changing attachment boxes",
  (kind) => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100 }),
        fc.integer({ min: 0, max: 100 }),
        fc.integer({ min: 31, max: 33 }),
        (x, y, rankOffset) => {
          const map = ResolvedMapSchema.parse(fixture);
          map.nodes.a.box = [x, y, 50, 30];
          map.nodes.b.box = [x + 52, y + rankOffset, 50, 30];
          map.callouts = kind === "callout" ? { "1": ["a"], "2": ["b"] } : {};
          const scenario = map.scenarios[0];
          scenario.display.nodeBadges = kind === "visit";
          scenario.steps = ["a", "b"].map((id) => ({
            ...scenario.steps[0],
            current: [id as (typeof scenario.steps)[0]["current"][number]],
          }));
          const boxes = { a: map.nodes.a.box, b: map.nodes.b.box };
          const occupied = Object.fromEntries(
            Object.entries(occupiedExtents(map, 10.5)).map(([id, e]) => [
              id,
              e.box,
            ]),
          );
          const problem = {
            nodes: Object.entries(boxes).map(([id, b]) => ({
              id,
              width: b[2],
              height: b[3],
            })),
            edges: [],
            groups: [],
            constraints: [],
          };
          const before = structuredClone({ map, problem });
          const system = crossRelations(problem, boxes, 0, undefined, occupied);
          const placed = applyRelations(
            system,
            solveRelations(system),
            boxes,
            0,
          );
          expect(placed.status).toBe("determined");
          if (placed.status !== "determined") throw new Error(placed.status);
          const a = placed.nodes.a,
            b = placed.nodes.b;
          // Independent extrema: callout extends 4 left; visit extends 6 right.
          const right = a[0] + 50 + (kind === "visit" ? 6 : 0);
          const left = b[0] - (kind === "callout" ? 4 : 0);
          expect(left).toBeGreaterThanOrEqual(right);
          for (const id of ["a", "b"])
            expect(placed.nodes[id].slice(1)).toEqual(boxes[id].slice(1));
          expect({ map, problem }).toEqual(before);
        },
      ),
      { seed: 264, numRuns: 20 },
    );
  },
);
