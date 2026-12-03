import { expect, test } from "vitest";
import type { StatedRelation } from "../../../src/layout/problem.js";
import { placeStated } from "../../../src/layout/relations/stated-solve.js";
import type { StatedInput } from "../../../src/layout/relations/stated-types.js";
import { checkStatedCertificate } from "../../../src/layout/relations/stated-certificate.js";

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

// Omitting the empty-lane minimum accepts gaps too small to draw positive
// lane boxes. Using engine padding instead rejects the 32-unit boundary.
for (const direction of ["down", "right"] as const)
  for (const count of [0, 1, 2])
    test.each([0, 24, 32, 40, 64])(
      `${direction}: gap %s reserves space for ${count} empty lanes`,
      (gap) => {
        const { input, hints } = control(direction, gap, count);
        const out = placeStated(input, hints);
        expect(out.status).toBe(gap < count * 32 ? "contradiction" : "placed");
        if (out.status === "placed") {
          const axis = direction === "down" ? 1 : 0;
          expect(out.boxes.b[axis] - out.boxes.a[axis] - 20).toBe(gap);
        }
        if (out.status !== "contradiction") return;
        expect(checkStatedCertificate(input, hints, out.certificate)).toBe(
          true,
        );
        expect(
          out.certificate.rows.some(
            (r) =>
              r.role === "separation" &&
              r.path.startsWith("lanes.empty") &&
              r.tier === "contractual" &&
              r.strength === "required" &&
              r.origin === "structural",
          ),
        ).toBe(true);
        const changed = structuredClone(input);
        changed.lanes = input.lanes.map((lane) => ({
          ...lane,
          lead: 0,
          trail: 0,
        }));
        expect(checkStatedCertificate(changed, hints, out.certificate)).toBe(
          true,
        );
        const proof = structuredClone(out.certificate);
        // A detached proof must retain the structural minimum, rather than
        // silently checking against a different source policy.
        Object.assign(proof.source.policy, { emptyLaneExtent: 0 });
        expect(checkStatedCertificate(input, hints, proof)).toBe(false);
      },
    );
