import { expect, test } from "vitest";
import { placeStated } from "../../../src/layout/relations/stated-solve.js";
import type { StatedInput } from "../../../src/layout/relations/stated-solve.js";
import { checkStatedCertificate } from "../../../src/layout/relations/stated-certificate.js";
import type { StatedRelation } from "../../../src/layout/problem.js";

const input: StatedInput = {
  boxes: { a: [0, 0, 40, 20], b: [80, 0, 40, 20] },
  direction: "down",
  lanes: [],
  pins: [
    { node: "a", at: [20, 10], path: "layout.hints[1]" },
    { node: "b", at: [100, 10], path: "layout.hints[2]" },
  ],
  sameRank: [],
  rankGap: 64,
  crossGap: 32,
};
const hints = [
  {
    kind: "relation",
    node: "b",
    side: "left",
    of: "a",
    exact: false,
    strength: "required",
    origin: "stated",
    path: "layout.hints[0]",
  } as StatedRelation,
];
const valid = () => {
  const out = placeStated(input, hints);
  if (out.status !== "contradiction") throw new Error(out.status);
  return structuredClone(out.certificate);
};
type Cert = ReturnType<typeof valid>;
const check = (cert: unknown) =>
  checkStatedCertificate(input, hints, cert as Cert);

test("the valid certificate still checks", () => {
  expect(check(valid())).toBe(true);
});

test("malformed certificates are rejected without throwing", () => {
  const changes: [string, (c: Record<string, unknown> & Cert) => unknown][] = [
    ["weight 1/00", (c) => (c.rows[0].weight = "1/00")],
    ["weight 1/0", (c) => (c.rows[0].weight = "1/0")],
    ["weight 01/1", (c) => (c.rows[0].weight = "01/1")],
    ["weight -0/1", (c) => (c.rows[0].weight = "-0/1")],
    ["weight 1.5/1", (c) => (c.rows[0].weight = "1.5/1")],
    [
      "weight number",
      (c) => ((c.rows[0] as unknown as Record<string, unknown>).weight = 1),
    ],
    ["no rows", (c) => (c.rows = [])],
    ["rows not a list", (c) => ((c as Record<string, unknown>).rows = {})],
    ["row null", (c) => ((c.rows as unknown[])[0] = null)],
    ["axis z", (c) => ((c as Record<string, unknown>).axis = "z")],
    [
      "row axis differs",
      (c) =>
        ((c.rows[0] as unknown as Record<string, unknown>).axis =
          c.axis === "x" ? "y" : "x"),
    ],
    [
      "kind unknown",
      (c) => ((c.rows[0] as unknown as Record<string, unknown>).kind = "other"),
    ],
    [
      "id missing",
      (c) => delete (c.rows[0] as unknown as Record<string, unknown>).id,
    ],
    ["duplicate row", (c) => c.rows.push({ ...c.rows[0] })],
    [
      "reverse false",
      (c) =>
        ((c.rows[0] as unknown as Record<string, unknown>).reverse = false),
    ],
    ["source missing", (c) => delete (c as Record<string, unknown>).source],
    ["sizes missing", (c) => delete (c as Record<string, unknown>).sizes],
    [
      "sizes malformed",
      (c) => ((c as Record<string, unknown>).sizes = { a: "wide" }),
    ],
    [
      "source malformed",
      (c) => ((c as Record<string, unknown>).source = { lanes: 3 }),
    ],
  ];
  for (const [name, change] of changes) {
    const cert = valid() as Record<string, unknown> & Cert;
    change(cert);
    expect(() => check(cert), name).not.toThrow();
    expect(check(cert), name).toBe(false);
  }
  for (const value of [null, undefined, 3, "x", []])
    expect(check(value)).toBe(false);
});

test("the v3 checker rejects other models and unknown certificate fields", () => {
  const cert = valid();
  expect(cert.model).toBe("concept-map/stated-relations/grid-1-64/v3");
  expect(check({ ...cert, model: cert.model + "-future" })).toBe(false);
  for (const [name, target] of [
    ["root", (c: Cert) => c],
    ["row", (c: Cert) => c.rows[0]],
    ["source", (c: Cert) => c.source],
    ["policy", (c: Cert) => c.source.policy],
    ["hint", (c: Cert) => c.source.hints[0]],
    ["pin", (c: Cert) => c.source.pins[0]],
    ["sizes", (c: Cert) => c.sizes],
  ] as const) {
    const changed = structuredClone(cert);
    Object.assign(target(changed), { futureField: true });
    expect.soft(check(changed), name).toBe(false);
  }
});
