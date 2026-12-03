import { expect, test } from "vitest";
import { placeStated } from "../../../src/layout/relations/stated-solve.js";
import type { StatedInput } from "../../../src/layout/relations/stated-solve.js";
import { checkStatedCertificate } from "../../../src/layout/relations/stated-certificate.js";
import type { StatedRelation } from "../../../src/layout/problem.js";

const input: StatedInput = {
  boxes: { a: [0, 0, 40, 20], b: [80, 0, 40, 20], c: [240, 0, 40, 20] },
  direction: "down",
  lanes: [],
  pins: [
    { node: "a", at: [20, 10], path: "layout.hints[1]" },
    { node: "c", at: [260, 10], path: "layout.hints[2]" },
  ],
  sameRank: [],
  rankGap: 64,
  crossGap: 32,
};
const hints = [
  {
    kind: "relation",
    node: "b",
    side: "right",
    of: "a",
    gap: 160,
    exact: false,
  },
  {
    kind: "relation",
    node: "c",
    side: "right",
    of: "b",
    gap: 64,
    exact: false,
  },
].map(
  (h, i) =>
    ({
      ...h,
      strength: "required",
      origin: "stated",
      path: `layout.hints[${i * 3}]`,
    }) as StatedRelation,
);

function certificate() {
  const out = placeStated(input, hints);
  if (out.status !== "contradiction") throw new Error(out.status);
  return out.certificate;
}

test("a contradiction certificate names authored and pinned rows and checks", () => {
  const cert = certificate();
  expect(new Set(cert.rows.map((r) => r.path))).toEqual(
    new Set([
      "layout.hints[0]",
      "layout.hints[3]",
      "layout.hints[1]",
      "layout.hints[2]",
    ]),
  );
  expect(checkStatedCertificate(input, hints, cert)).toBe(true);
  expect(JSON.parse(JSON.stringify(cert))).toEqual(cert);
});

test("tampered certificates are rejected", () => {
  const tampered: ((c: ReturnType<typeof certificate>) => void)[] = [
    (c) => (c.model = "other"),
    (c) => (c.axis = "y"),
    (c) => c.rows.pop(),
    (c) => (c.rows[0].weight = "0/1"),
    (c) => (c.rows[0].weight = "7/3"),
    (c) => (c.rows[0].path = "layout.hints[9]"),
    (c) => (c.rows[0].role = "align"),
    (c) => (c.rows[0].id = "missing"),
    (c) => c.rows.push({ ...c.rows[0] }),
  ];
  for (const change of tampered) {
    const cert = certificate();
    change(cert);
    expect(checkStatedCertificate(input, hints, cert)).toBe(false);
  }
  const bound = certificate();
  const row = bound.rows.find((r) => r.kind === "bound");
  if (row) {
    row.weight = row.weight.startsWith("-")
      ? row.weight.slice(1)
      : `-${row.weight}`;
    expect(checkStatedCertificate(input, hints, bound)).toBe(false);
  }
});

test("a certificate does not check against different hints", () => {
  const cert = certificate();
  const weaker = hints.map((h) => ({ ...h, gap: 0 }) as StatedRelation);
  expect(checkStatedCertificate(input, weaker, cert)).toBe(false);
});

test("source proofs retain row tiers and both measured sizes in ticks", () => {
  const cert = certificate();
  expect(cert.model).toBe("concept-map/stated-relations/grid-1-64/v2");
  expect(cert.sizes).toEqual({
    a: [2560, 1280],
    b: [2560, 1280],
    c: [2560, 1280],
  });
  expect(cert.rows.every((r) => r.strength === "required")).toBe(true);
  expect(
    cert.rows.filter((r) => r.role === "relation").map((r) => r.tier),
  ).toEqual(["authored", "authored"]);
  expect(
    cert.rows
      .filter((r) => r.role === "pin")
      .every((r) => r.tier === "contractual"),
  ).toBe(true);
});

test.each(["tier", "strength", "origin", "axis"] as const)(
  "reject a source proof with altered row %s",
  (field) => {
    const cert = certificate();
    Object.assign(cert.rows[0], {
      [field]: {
        tier: "conditional",
        strength: "preferred",
        origin: "engine",
        axis: "y",
      }[field],
    });
    expect(checkStatedCertificate(input, hints, cert)).toBe(false);
  },
);

test.each([0, 1])("reject a proof with altered box size on axis %s", (axis) => {
  const cert = certificate();
  const changed = structuredClone(input);
  const box = [...changed.boxes.b];
  box[axis + 2] += 1 / 64;
  changed.boxes = {
    ...changed.boxes,
    b: box as [number, number, number, number],
  };
  // The contradiction still holds: accepting it would silently substitute
  // a different measurement model for the recorded one.
  expect(checkStatedCertificate(changed, hints, cert)).toBe(false);
});

test("reject missing or altered recorded sizes", () => {
  for (const sizes of [
    undefined,
    {},
    { a: [2561, 1280], b: [2560, 1280], c: [2560, 1280] },
  ]) {
    const cert = { ...certificate(), sizes };
    expect(
      checkStatedCertificate(
        input,
        hints,
        cert as ReturnType<typeof certificate>,
      ),
    ).toBe(false);
  }
});
