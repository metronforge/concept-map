import { expect, test } from "vitest";
import fc from "fast-check";
import { placeStated } from "../../../src/layout/relations/stated-solve.js";
import type { StatedInput } from "../../../src/layout/relations/stated-solve.js";
import { statedRelationVerdict } from "../../../src/layout/stages/relation-check.js";
import type { StatedRelation } from "../../../src/layout/problem.js";
import type { ResolvedMap } from "../../../src/schema.js";

// Small systems on x with whole-unit boxes. An exhaustive search over whole
// units is an independent oracle: it can only show feasibility, so every
// claimed contradiction must leave it without a point.
type Box = [number, number, number, number];
const ids = ["a", "b", "c"];
const R = 24;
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
const relation = fc.oneof(
  fc.record({
    kind: fc.constant("relation"),
    node: fc.constantFrom(...ids),
    side: fc.constantFrom("right", "left"),
    of: fc.constantFrom(...ids),
    gap: fc.integer({ min: 0, max: 3 }),
    exact: fc.boolean(),
  }),
  fc.record({
    kind: fc.constant("between"),
    node: fc.constantFrom(...ids),
    of: fc.tuple(fc.constantFrom(...ids), fc.constantFrom(...ids)),
    at: fc.constant([1, 2]),
    axes: fc.constant(["x"]),
  }),
);
const system = fc.record({
  sizes: fc.array(fc.integer({ min: 1, max: 4 }), {
    minLength: 3,
    maxLength: 3,
  }),
  start: fc.array(fc.integer({ min: 0, max: R - 4 }), {
    minLength: 3,
    maxLength: 3,
  }),
  pinned: fc.subarray(ids, { maxLength: 2 }),
  hints: fc.array(relation, { minLength: 1, maxLength: 3 }),
});

function oracle(
  sizes: number[],
  fixed: Map<string, number>,
  hints: StatedRelation[],
): boolean {
  const free = ids.filter((id) => !fixed.has(id));
  const at = new Map(fixed);
  const search = (k: number): boolean => {
    if (k === free.length) {
      const boxes = Object.fromEntries(
        ids.map((id, i) => [id, [at.get(id)!, 0, sizes[i], 1] as Box]),
      );
      return hints.every((h) => holds(h, boxes));
    }
    for (let x = -R; x <= 2 * R; x++) {
      at.set(free[k], x);
      if (search(k + 1)) return true;
    }
    return false;
  };
  return search(0);
}

test("claimed contradictions have no point; placements satisfy every hint", () => {
  const counts = {
    placed: 0,
    contradiction: 0,
    branch: 0,
    undecided: 0,
    oracleOnly: 0,
  };
  fc.assert(
    fc.property(system, ({ sizes, start, pinned, hints }) => {
      const valid = hints.filter((h) =>
        h.kind === "relation"
          ? h.node !== h.of
          : new Set([h.node, ...h.of]).size === 3,
      );
      fc.pre(valid.length > 0);
      const stated = valid.map(
        (h, i) =>
          ({
            ...h,
            strength: "required",
            origin: "stated",
            path: `layout.hints[${i}]`,
          }) as StatedRelation,
      );
      const boxes = Object.fromEntries(
        ids.map((id, i) => [id, [start[i], 0, sizes[i], 1] as Box]),
      );
      const input: StatedInput = {
        boxes,
        direction: "down",
        lanes: [],
        pins: pinned.map((id) => ({
          node: id,
          at: [start[ids.indexOf(id)] + sizes[ids.indexOf(id)] / 2, 0.5],
          path: `pins.${id}`,
        })),
        sameRank: [],
        rankGap: 64,
        crossGap: 0,
      };
      const out = placeStated(input, stated);
      counts[out.status]++;
      const fixed = new Map(pinned.map((id) => [id, start[ids.indexOf(id)]]));
      if (out.status === "placed") {
        for (const h of stated)
          expect(holds(h, out.boxes as Record<string, Box>)).toBe(true);
        for (const id of pinned) expect(out.boxes[id][0]).toBe(boxes[id][0]);
      } else if (out.status === "contradiction")
        expect(oracle(sizes, fixed, stated)).toBe(false);
      else if (oracle(sizes, fixed, stated)) counts.oracleOnly++;
    }),
    { numRuns: 150 },
  );
  // Feasible systems the oracle finds but layout leaves unplaced stay rare.
  expect(counts.oracleOnly).toBeLessThanOrEqual(counts.placed);
});
