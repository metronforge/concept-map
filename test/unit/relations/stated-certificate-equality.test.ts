import { expect, test } from "vitest";
import fc from "fast-check";
import { checkStatedCertificate } from "../../../src/layout/relations/stated-certificate.js";
import { placeStated } from "../../../src/layout/relations/stated-solve.js";
import type {
  CertificateRow,
  StatedCertificate,
  StatedInput,
} from "../../../src/layout/relations/stated-types.js";
import type { StatedRelation } from "../../../src/layout/problem.js";

const scene = fc.record({
  start: fc.integer({ min: -1024, max: 1024 }),
  width: fc.integer({ min: 32, max: 512 }),
  height: fc.integer({ min: 32, max: 512 }),
  gap: fc.integer({ min: 1, max: 128 }),
  slack: fc.integer({ min: 1, max: 16 }),
  scale: fc.integer({ min: 10, max: 99 }),
});
type Facts = typeof scene extends fc.Arbitrary<infer T> ? T : never;
type Axis = "x" | "y";

// Two pinned leading edges have difference size(a) + gap +/- slack, in ticks.
// Build the proof from that equation, without compiler, model or proof helpers.
function fixture(f: Facts, axis: Axis, sign: 1 | -1, exact: boolean) {
  const size = axis === "x" ? f.width : f.height;
  const end = f.start + size + f.gap - sign * f.slack;
  const input: StatedInput = {
    boxes: {
      a: [0, 0, f.width / 64, f.height / 64],
      b: [100, 100, (f.width + 2) / 64, (f.height + 4) / 64],
    },
    direction: axis === "x" ? "right" : "down",
    lanes: [],
    sameRank: [],
    pins: [
      {
        node: "a",
        path: "pin.a",
        at: [
          ((axis === "x" ? f.start : 0) + f.width / 2) / 64,
          ((axis === "y" ? f.start : 0) + f.height / 2) / 64,
        ],
      },
      {
        node: "b",
        path: "pin.b",
        at: [
          ((axis === "x" ? end : 0) + (f.width + 2) / 2) / 64,
          ((axis === "y" ? end : 0) + (f.height + 4) / 2) / 64,
        ],
      },
    ],
    rankGap: 4,
    crossGap: 32,
  };
  const hints: StatedRelation[] = [
    {
      kind: "relation",
      node: "b",
      of: "a",
      side: axis === "x" ? "right" : "below",
      gap: f.gap / 64,
      exact,
      path: "hint",
      strength: "required",
      origin: "stated",
    },
  ];
  const rows: CertificateRow[] = [
    {
      id: "hint#0",
      path: "hint",
      axis,
      role: "relation",
      tier: "authored",
      origin: "authored",
      strength: "required",
      kind: exact ? "equality" : "bound",
      weight: `${sign * f.scale}/1`,
    },
    ...(["a", "b"] as const).map((node, i): CertificateRow => ({
      id: `pin.${node}#${axis}`,
      path: `pin.${node}`,
      axis,
      role: "pin",
      tier: "contractual",
      origin: "authored",
      strength: "required",
      kind: "equality",
      weight: `${(i === 0 ? sign : -sign) * f.scale}/1`,
    })),
  ];
  const certificate: StatedCertificate = {
    model: "concept-map/stated-relations/grid-1-64/v2",
    axis,
    sizes: { a: [f.width, f.height], b: [f.width + 2, f.height + 4] },
    source: {
      direction: input.direction,
      rankGap: 4,
      crossGap: 32,
      lanes: [],
      sameRank: [],
      pins: structuredClone(input.pins),
      hints: structuredClone(hints),
      policy: {
        ticksPerUnit: 64,
        sizeRounding: "ceil",
        pinAnchor: "exact-centre",
        sameRankAnchor: "leading-edge",
        centreEncoding: "doubled",
        laneGap: 0,
        emptyLaneExtent: 32,
      },
    },
    rows,
  };
  // Independent weighted rows: (-a+b)*s + a*s - b*s = 0;
  // right side = s*(size+gap+start-end) = scale*slack > 0.
  expect(sign * f.scale * (size + f.gap + f.start - end)).toBe(
    f.scale * f.slack,
  );
  return { input, hints, certificate };
}

// Catch dropped source equalities, reversed terms, erased row provenance,
// and minimum bounds silently promoted to equalities by the checker.
test("independently rebuilt signed rows check only when the source allows their weights", () => {
  fc.assert(
    fc.property(scene, (facts) => {
      for (const axis of ["x", "y"] as const)
        for (const sign of [1, -1] as const) {
          const { input, hints, certificate } = fixture(
            facts,
            axis,
            sign,
            true,
          );
          expect(checkStatedCertificate(input, hints, certificate)).toBe(true);
          const out = placeStated(input, hints);
          expect(out.status).toBe("contradiction");
          if (out.status !== "contradiction") throw new Error(out.status);
          // Solver emits positive bounds; the hand proof uses signed equalities.
          const expected = certificate.rows.map((row): CertificateRow => {
            const { weight, ...metadata } = row;
            const reverse = Number(weight.split("/")[0]) < 0;
            return {
              ...metadata,
              kind: "bound",
              weight: "1/1",
              ...(reverse ? { reverse: true } : {}),
            };
          });
          const byId = (a: CertificateRow, b: CertificateRow) =>
            a.id.localeCompare(b.id);
          expect([...out.certificate.rows].sort(byId)).toEqual(
            expected.sort(byId),
          );
          // Update both live and recorded source, leaving a negative equality
          // multiplier for what is now only a minimum. With surplus space the
          // pinned drawing is feasible, so the forged contradiction must fail.
          const minimum = fixture(facts, axis, sign, false);
          minimum.certificate.rows[0].kind = "equality";
          expect(
            checkStatedCertificate(
              minimum.input,
              minimum.hints,
              minimum.certificate,
            ),
          ).toBe(false);
          if (sign === -1)
            expect(placeStated(minimum.input, minimum.hints).status).toBe(
              "placed",
            );
          // Positive minimum multipliers remain valid when pins fall short.
          if (sign === 1) {
            minimum.certificate.rows[0].kind = "bound";
            expect(
              checkStatedCertificate(
                minimum.input,
                minimum.hints,
                minimum.certificate,
              ),
            ).toBe(true);
          }
        }
    }),
    { numRuns: 30 },
  );
});
