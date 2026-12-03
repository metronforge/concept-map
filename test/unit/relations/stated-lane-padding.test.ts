import { expect, test } from "vitest";
import type { StatedRelation } from "../../../src/layout/problem.js";
import { placeStated } from "../../../src/layout/relations/stated-solve.js";
import type { StatedInput } from "../../../src/layout/relations/stated-solve.js";
import { checkStatedCertificate } from "../../../src/layout/relations/stated-certificate.js";

// Both members are 20 units wide and high. The engine reserves 20 units
// on each side of a lane boundary; source lane order requires only gap >= 0.
function control(direction: "down" | "right", gap: number) {
  const input: StatedInput = {
    boxes: { a: [0, 0, 20, 20], b: [60, 60, 20, 20] },
    direction,
    lanes: [
      { id: "first", nodes: ["a"], lead: 20, trail: 20 },
      { id: "second", nodes: ["b"], lead: 20, trail: 20 },
    ],
    pins: [],
    sameRank: [],
    rankGap: 64,
    crossGap: 32,
  };
  const hint: StatedRelation = {
    kind: "relation",
    node: "b",
    of: "a",
    side: direction === "down" ? "below" : "right",
    gap,
    exact: true,
    strength: "required",
    origin: "stated",
    path: "layout.hints[0]",
  };
  return { input, hints: [hint] };
}

for (const direction of ["down", "right"] as const) {
  test.each([0, 24])(
    `${direction}: gap %s gives way to the required relation`,
    (gap) => {
      const { input, hints } = control(direction, gap);
      const out = placeStated(input, hints);
      expect(out.status).toBe("placed");
      if (out.status !== "placed") return;
      const axis = direction === "down" ? 1 : 0;
      expect(out.boxes.b[axis] - out.boxes.a[axis] - 20).toBe(gap);
    },
  );

  test(`${direction}: gap 40 preserves the engine lane padding`, () => {
    const { input, hints } = control(direction, 40);
    expect(placeStated(input, hints).status).toBe("placed");
  });

  test(`${direction}: overlapping lane members contradict source order`, () => {
    const { input, hints } = control(direction, -1);
    const out = placeStated(input, hints);
    expect(out.status).toBe("contradiction");
    if (out.status !== "contradiction") return;
    expect(checkStatedCertificate(input, hints, out.certificate)).toBe(true);
    // Source proofs must not depend on any engine padding measurement.
    const changed = {
      ...input,
      lanes: input.lanes.map((lane) => ({ ...lane, lead: 200, trail: 200 })),
    };
    expect(checkStatedCertificate(changed, hints, out.certificate)).toBe(true);
  });
}
