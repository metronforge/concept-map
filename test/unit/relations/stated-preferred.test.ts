import { expect, test } from "vitest";
import { placeStated } from "../../../src/layout/relations/stated-solve.js";
import type { StatedInput } from "../../../src/layout/relations/stated-solve.js";
import type { StatedRelation } from "../../../src/layout/problem.js";
import { checkStatedCertificate } from "../../../src/layout/relations/stated-certificate.js";

const input: StatedInput = {
  boxes: { a: [0, 0, 40, 20], b: [80, 80, 40, 20] },
  direction: "down",
  lanes: [],
  pins: [
    { node: "a", at: [20, 10], path: "layout.hints[1]" },
    { node: "b", at: [100, 90], path: "layout.hints[2]" },
  ],
  sameRank: [],
  rankGap: 64,
  crossGap: 32,
};
const align: StatedRelation = {
  kind: "align",
  nodes: ["a", "b"],
  same: "x",
  anchor: "start",
  strength: "required",
  origin: "stated",
  path: "layout.hints[0]",
};

test.each(["x", "y"] as const)(
  "a preferred alignment on %s cannot certify a source contradiction",
  (same) => {
    expect(
      placeStated(input, [{ ...align, same, strength: "preferred" }]),
    ).toMatchObject({ status: "branch", axis: same });
  },
);

test.each(["down", "right"] as const)(
  "a preferred same-rank group with direction %s is conditional",
  (direction) => {
    expect(
      placeStated(
        {
          ...input,
          direction,
          sameRank: [
            {
              nodes: ["a", "b"],
              path: "layout.hints[0]",
              strength: "preferred",
            },
          ],
        },
        [],
      ),
    ).toMatchObject({ status: "branch" });
  },
);

test("relabeling a source proof as preferred cannot make it a source certificate", () => {
  const out = placeStated(input, [align]);
  expect(out.status).toBe("contradiction");
  if (out.status !== "contradiction") return;
  expect(checkStatedCertificate(input, [align], out.certificate)).toBe(true);
  const cert = structuredClone(out.certificate);
  for (const row of cert.rows)
    if (row.path === align.path) row.strength = "preferred";
  expect(
    checkStatedCertificate(input, [{ ...align, strength: "preferred" }], cert),
  ).toBe(false);
});
