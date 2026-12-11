import { expect, test } from "vitest";
import type { StatedRelation } from "../../../src/layout/problem.js";
import { placeStated } from "../../../src/layout/relations/stated-solve.js";
import type { StatedInput } from "../../../src/layout/relations/stated-types.js";

function control(direction: "down" | "right", gap: number, count: number) {
  const input: StatedInput = {
    boxes: { a: [0, 0, 20, 20], b: [100, 100, 20, 20] },
    direction,
    lanes: [
      { id: "first", nodes: ["a"], lead: 20, trail: 20 },
      ...Array.from({ length: count }, (_, k) => ({
        id: `empty${k}`,
        nodes: [],
        lead: 999,
        trail: 999,
      })),
      { id: "last", nodes: ["b"], lead: 20, trail: 20 },
    ],
    pins: [],
    sameRank: [],
    rankGap: 64,
    crossGap: 32,
  };
  const hints: StatedRelation[] = [
    {
      kind: "relation",
      node: "b",
      of: "a",
      side: direction === "down" ? "below" : "right",
      gap,
      exact: true,
      strength: "required",
      origin: "stated",
      path: "hint",
    },
  ];
  return { input, hints };
}

// ADR 0034: like the source rows of the placement state, the source model
// charges no room for empty lanes. Room for them is a conditional engine
// choice, which yields to an exact gap; drawing the lanes is checked later.
for (const direction of ["down", "right"] as const)
  for (const count of [0, 1, 2])
    test.each([0, 24, 32, 40, 64])(
      `${direction}: gap %s is placed across ${count} empty lanes`,
      (gap) => {
        const { input, hints } = control(direction, gap, count);
        const out = placeStated(input, hints);
        expect(out.status).toBe("placed");
        if (out.status !== "placed") return;
        const axis = direction === "down" ? 1 : 0;
        expect(out.boxes.b[axis] - out.boxes.a[axis] - 20).toBe(gap);
      },
    );
