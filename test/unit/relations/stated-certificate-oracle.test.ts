import { expect, test } from "vitest";
import { placeStated } from "../../../src/layout/relations/stated-solve.js";
import type {
  StatedCertificate,
  StatedInput,
} from "../../../src/layout/relations/stated-types.js";
import type { StatedRelation } from "../../../src/layout/problem.js";

type Row = readonly [number, number, number, number];
// Hand-written original rows: coefficients of a,b,c, then the right side,
// all in ticks. No production compiler, normalization or proof helper is used.
function checkArithmetic(cert: StatedCertificate, rows: Record<string, Row>) {
  const weights = cert.rows.map((row) => row.weight.split("/").map(BigInt));
  const denominator = weights.reduce((d, [, q]) => d * q, 1n);
  const sum = [0n, 0n, 0n, 0n];
  for (const [k, row] of cert.rows.entries()) {
    const original = rows[row.id];
    expect(original, row.id).toBeDefined();
    const [p, q] = weights[k];
    expect(q).toBeGreaterThan(0n);
    if (row.kind === "bound") expect(p).toBeGreaterThanOrEqual(0n);
    const weight = p * (denominator / q) * (row.reverse ? -1n : 1n);
    original.forEach((value, i) => (sum[i] += BigInt(value) * weight));
  }
  expect(sum.slice(0, 3)).toEqual([0n, 0n, 0n]);
  expect(sum[3]).toBeGreaterThan(0n);
}

const input = (axis: "x" | "y"): StatedInput => ({
  boxes: { a: [0, 0, 2, 4], b: [10, 10, 4, 2], c: [20, 20, 6, 6] },
  direction: axis === "x" ? "right" : "down",
  lanes: [],
  pins: [
    { node: "a", at: [1, 2], path: "pin.a" },
    { node: "b", at: [12, 11], path: "pin.b" },
    { node: "c", at: [23, 23], path: "pin.c" },
  ],
  sameRank: [],
  rankGap: 0,
  crossGap: 0,
});
const hard = (hint: object): StatedRelation =>
  ({
    ...hint,
    path: "hint",
    strength: "required",
    origin: "stated",
  }) as StatedRelation;

function prove(
  source: StatedInput,
  hints: StatedRelation[],
  rows: Record<string, Row>,
) {
  const out = placeStated(source, hints);
  expect(out.status).toBe("contradiction");
  if (out.status !== "contradiction") throw new Error(out.status);
  const axis = out.certificate.axis;
  checkArithmetic(out.certificate, {
    [`pin.a#${axis}`]: [1, 0, 0, 0],
    [`pin.b#${axis}`]: [0, 1, 0, 640],
    [`pin.c#${axis}`]: [0, 0, 1, 1280],
    ...rows,
  });
  return out.certificate;
}

// These controls catch a wrong size offset, centre scaling, row sign,
// row-id mapping or source/conditional mix-up shared by solver and checker.
for (const axis of ["x", "y"] as const) {
  for (const exact of [false, true])
    for (const after of [false, true])
      test(`${axis}: independently sum ${exact ? "exact" : "minimum"} ${after ? "forward" : "backward"} relation proof`, () => {
        const source = input(axis);
        const side =
          axis === "x" ? (after ? "right" : "left") : after ? "below" : "above";
        const size = axis === "x" ? (after ? 2 : 4) : after ? 4 : 2;
        prove(
          source,
          [
            hard({
              kind: "relation",
              node: "b",
              of: "a",
              side,
              gap: 24,
              exact,
            }),
          ],
          {
            "hint#0": after
              ? [-1, 1, 0, (size + 24) * 64]
              : [1, -1, 0, (size + 24) * 64],
          },
        );
      });

  test.each(["start", "centre", "end"])(
    `${axis}: independently sum %s alignment proof`,
    (anchor) => {
      const offset = anchor === "start" ? 0 : anchor === "centre" ? 128 : 256;
      prove(
        input(axis),
        [hard({ kind: "align", nodes: ["a", "b"], same: axis, anchor })],
        {
          // Whole-tick offsets are differences: x_b − x_a = offset / 2.
          "hint#0": [-1, 1, 0, (axis === "x" ? -offset : offset) / 2],
        },
      );
    },
  );

  test(`${axis}: independently sum rounded centre alignment proof`, () => {
    // b is one tick wider or taller, so the centres differ by half a tick;
    // the alignment rounds that down to a whole-tick difference.
    const source = input(axis);
    const b = [...source.boxes.b] as [number, number, number, number];
    b[axis === "x" ? 2 : 3] += 1 / 64;
    const at: [number, number] = [12, 11];
    at[axis === "x" ? 0 : 1] += 1 / 128;
    prove(
      {
        ...source,
        boxes: { ...source.boxes, b },
        pins: source.pins.map((pin) =>
          pin.node === "b" ? { ...pin, at } : pin,
        ),
      },
      [
        hard({
          kind: "align",
          nodes: ["a", "b"],
          same: axis,
          anchor: "centre",
        }),
      ],
      { "hint#0": [-1, 1, 0, axis === "x" ? -65 : 63] },
    );
  });

  test(`${axis}: independently sum fractional between proof`, () => {
    prove(
      input(axis),
      [
        hard({
          kind: "between",
          node: "b",
          of: ["a", "c"],
          at: [1, 3],
          axes: [axis],
        }),
      ],
      {
        "hint#0": [-4, 6, -2, axis === "x" ? -128 : 512],
      },
    );
  });

  test.each([0, 24])(
    `${axis}: independently sum spacing proof with minimum %s`,
    (gap) => {
      const source = { ...input(axis), rankGap: gap, crossGap: gap };
      prove(
        source,
        [hard({ kind: "equalSpacing", nodes: ["a", "b", "c"], axis })],
        {
          "hint#0": [-1, 1, 0, ((axis === "x" ? 2 : 4) + gap) * 64],
          "hint#1": [0, -1, 1, ((axis === "x" ? 4 : 2) + gap) * 64],
          "hint#2": [-1, 2, -1, axis === "x" ? -128 : 128],
        },
      );
    },
  );

  test(`${axis}: independently sum lane proof across an empty lane`, () => {
    const source = input(axis);
    source.lanes = [
      { id: "first", nodes: ["c"], lead: 20, trail: 20 },
      { id: "empty", nodes: [], lead: 999, trail: 999 },
      { id: "last", nodes: ["a"], lead: 20, trail: 20 },
    ];
    const cert = prove(source, [], { "lane:first:c:last:a": [1, 0, -1, 2432] });
    expect(cert.rows.some((r) => r.role === "separation")).toBe(true);
  });

  test(`${axis}: conditional padding across an empty lane cannot prove a source conflict`, () => {
    const source = input(axis);
    source.lanes = [
      { id: "first", nodes: ["a"], lead: 20, trail: 20 },
      { id: "empty", nodes: [], lead: 999, trail: 999 },
      { id: "last", nodes: ["c"], lead: 20, trail: 20 },
    ];
    // Gaps 34 on x and 32 on y fit the contractual empty lane,
    // even though the engine asks for 40. b stays unassigned.
    source.pins = source.pins.map((pin) =>
      pin.node === "c" ? { ...pin, at: [39, 39] } : pin,
    );
    expect(placeStated(source, []).status).toBe("placed");
  });

  test(`${axis}: independently sum required same-rank proof`, () => {
    const source = input(axis);
    source.sameRank = [
      { nodes: ["a", "b"], path: "group", strength: "required" },
    ];
    prove(source, [], { "group#0": [-1, 1, 0, 0] });
  });
}
