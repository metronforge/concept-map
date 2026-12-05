import { expect, test } from "vitest";
import fc from "fast-check";
import { checkStatedCertificate } from "../../../src/layout/relations/stated-certificate.js";
import type { StatedRelation } from "../../../src/layout/problem.js";
import type {
  CertificateRow,
  StatedCertificate,
  StatedInput,
} from "../../../src/layout/relations/stated-types.js";

const scene = fc.record({
  start: fc.integer({ min: -512, max: 512 }),
  width: fc.integer({ min: 32, max: 256 }),
  height: fc.integer({ min: 32, max: 256 }),
  rank: fc.integer({ min: 4, max: 128 }),
  extra: fc.integer({ min: 2, max: 128 }),
});
type Facts = typeof scene extends fc.Arbitrary<infer T> ? T : never;
type Axis = "x" | "y";

function fixture(
  f: Facts,
  direction: "right" | "down",
  axis: Axis,
  sign: 1 | -1,
) {
  // Cross spacing deliberately exceeds rank spacing by at least two ticks.
  const gap =
    (axis === "x") === (direction === "right") ? f.rank : f.rank + f.extra;
  const size = axis === "x" ? f.width : f.height;
  const end = f.start + size + gap - sign;
  const pins = [f.start, end].map((leading, i) => ({
    node: i === 0 ? "a" : "b",
    path: `pin.${i === 0 ? "a" : "b"}`,
    at: [
      ((axis === "x" ? leading : 0) + f.width / 2) / 64,
      ((axis === "y" ? leading : 0) + f.height / 2) / 64,
    ] as const,
  }));
  const input: StatedInput = {
    boxes: {
      a: [0, 0, f.width / 64, f.height / 64],
      b: [100, 100, f.width / 64, f.height / 64],
    },
    direction,
    pins,
    lanes: [],
    sameRank: [],
    rankGap: f.rank / 64,
    crossGap: (f.rank + f.extra) / 64,
  };
  const hints: StatedRelation[] = [
    {
      kind: "relation",
      node: "b",
      of: "a",
      side: axis === "x" ? "right" : "below",
      exact: true,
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
      kind: "equality",
      weight: `${sign}/1`,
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
      weight: `${i === 0 ? sign : -sign}/1`,
    })),
  ];
  const certificate: StatedCertificate = {
    model: "concept-map/stated-relations/grid-1-64/v2",
    axis,
    sizes: { a: [f.width, f.height], b: [f.width, f.height] },
    rows,
    source: {
      direction,
      rankGap: input.rankGap,
      crossGap: input.crossGap,
      lanes: [],
      sameRank: [],
      pins: structuredClone(pins),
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
  };
  // Weighted coefficients cancel: s*(-a+b) + s*a - s*b = 0.
  expect(sign * (size + gap + f.start - end)).toBe(1);
  return { input, hints, certificate, gap, size, end };
}

// Catch rank-only, cross-only and reversed default-gap selection when a hint
// omits gap. Hand-built signed proofs distinguish either direction of error.
test("certificates rebuild omitted gaps from the source direction on both axes", () => {
  fc.assert(
    fc.property(scene, (facts) => {
      for (const direction of ["right", "down"] as const)
        for (const axis of ["x", "y"] as const)
          for (const sign of [1, -1] as const) {
            const { input, hints, certificate, gap, size, end } = fixture(
              facts,
              direction,
              axis,
              sign,
            );
            expect(checkStatedCertificate(input, hints, certificate)).toBe(
              true,
            );
            // Change live and recorded spacing together: source identity still
            // matches, so only independently rebuilt row arithmetic can reject.
            const swapped = {
              ...input,
              rankGap: input.crossGap,
              crossGap: input.rankGap,
            };
            const forged = structuredClone(certificate);
            forged.source.rankGap = swapped.rankGap;
            forged.source.crossGap = swapped.crossGap;
            const otherGap = facts.rank * 2 + facts.extra - gap;
            const residual = sign * (size + otherGap + facts.start - end);
            expect(checkStatedCertificate(swapped, hints, forged)).toBe(
              residual > 0,
            );
          }
    }),
    { numRuns: 30, seed: 22806 },
  );
});
