import { expect, test } from "vitest";
import fc from "fast-check";
import { checkStatedCertificate } from "../../../src/layout/relations/stated-certificate.js";
import type {
  CertificateRow,
  StatedCertificate,
  StatedInput,
} from "../../../src/layout/relations/stated-types.js";

const scene = fc.record({
  start: fc.integer({ min: -512, max: 512 }),
  delta: fc.integer({ min: 1, max: 128 }),
  width: fc.integer({ min: 32, max: 256 }),
  height: fc.integer({ min: 32, max: 256 }),
  numerator: fc.integer({ min: 10, max: 99 }),
  denominator: fc.integer({ min: 10, max: 99 }),
});

type Facts = typeof scene extends fc.Arbitrary<infer T> ? T : never;

function fixture(f: Facts, axis: "x" | "y") {
  // Two pins require a=start and a=start+delta on either axis. Subtracting
  // the first equation from the second gives 0=delta, independently of size.
  const pins = ["low", "high"].map((name, i) => ({
    node: "a",
    path: `pin.${name}`,
    at: [
      (f.start + i * f.delta + f.width / 2) / 64,
      (f.start + i * f.delta + f.height / 2) / 64,
    ] as const,
  }));
  const input: StatedInput = {
    boxes: { a: [0, 0, f.width / 64, f.height / 64] },
    direction: "down",
    pins,
    lanes: [],
    sameRank: [],
    rankGap: 4,
    crossGap: 32,
  };
  const rows: CertificateRow[] = ["low", "high"].map((name, i) => ({
    id: `pin.${name}#${axis}`,
    path: `pin.${name}`,
    axis,
    role: "pin",
    origin: "authored",
    tier: "contractual",
    strength: "required",
    kind: "equality",
    weight: `${i === 0 ? -f.numerator : f.numerator}/${f.denominator}`,
  }));
  const certificate: StatedCertificate = {
    model: "concept-map/stated-relations/grid-1-64/v2",
    axis,
    rows,
    sizes: { a: [f.width, f.height] },
    source: {
      direction: "down",
      pins: structuredClone(pins),
      lanes: [],
      sameRank: [],
      hints: [],
      rankGap: 4,
      crossGap: 32,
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
  return { input, certificate };
}

// Catch relaxed kind/reverse/weight guards, callable records, coordinated
// invalid axes and equality aliases that overwrite an already weighted row.
test("untrusted certificate shapes are rejected beside independently valid proofs", () => {
  fc.assert(
    fc.property(scene, (facts) => {
      for (const axis of ["x", "y"] as const) {
        const { input, certificate } = fixture(facts, axis);
        const check = (claim: unknown) =>
          checkStatedCertificate(input, [], claim as StatedCertificate);
        const changeRow = (fields: Record<string, unknown>, index = 0) => ({
          ...certificate,
          rows: certificate.rows.map((row, i) =>
            i === index ? { ...row, ...fields } : row,
          ),
        });
        expect(check(certificate)).toBe(true);
        // Hold every other field and row fixed while changing only kind.
        expect(check(changeRow({ kind: "bound" }, 1))).toBe(true);
        expect(check(changeRow({ kind: "unknown" }, 1))).toBe(false);
        // The negative equality multiplier can instead weight the reverse bound.
        const bounds = certificate.rows.map((row, i) => ({
          ...row,
          kind: "bound",
          weight: `${facts.numerator}/${facts.denominator}`,
          ...(i === 0 ? { reverse: true } : {}),
        }));
        expect(check({ ...certificate, rows: bounds })).toBe(true);
        expect(check(changeRow({ reverse: true }))).toBe(true);
        for (const kind of ["unknown", null, undefined, 0])
          expect(check(changeRow({ kind }))).toBe(false);
        for (const reverse of [false, null, 0, "true"])
          expect(check(changeRow({ reverse }))).toBe(false);
        for (const field of [
          "id",
          "path",
          "role",
          "origin",
          "tier",
          "strength",
        ])
          expect(check(changeRow({ [field]: 0 }))).toBe(false);
        expect(check(changeRow({ axis: axis === "x" ? "y" : "x" }))).toBe(
          false,
        );
        const weight = certificate.rows[0].weight;
        for (const malformed of [
          Object(weight),
          null,
          facts.numerator,
          `${weight}suffix`,
          `${weight}0suffix`,
          `-${facts.numerator}/0`,
          `-0${facts.numerator}/${facts.denominator}`,
          `-${facts.numerator}/0${facts.denominator}`,
          `-${facts.numerator}`,
        ])
          expect(check(changeRow({ weight: malformed }))).toBe(false);
        for (const rows of [null, undefined, {}, [], [null], [undefined]])
          expect(check({ ...certificate, rows })).toBe(false);
        // Enumerable correct data on a function still is not a plain record.
        const callableRow = Object.assign(() => undefined, certificate.rows[0]);
        expect(
          check({ ...certificate, rows: [callableRow, certificate.rows[1]] }),
        ).toBe(false);
        const callableSizes = Object.assign(() => undefined, certificate.sizes);
        expect(check({ ...certificate, sizes: callableSizes })).toBe(false);
        expect(check({ ...certificate, sizes: null })).toBe(false);
        expect(check({ ...certificate, model: 0 })).toBe(false);
        // Changing axis alone also fails row lookup. Rename both row ids and
        // axes together, so that only the supported-axis contract can reject.
        expect(
          check({
            ...certificate,
            axis: "z",
            rows: certificate.rows.map((row) => ({
              ...row,
              axis: "z",
              id: `${row.path}#z`,
            })),
          }),
        ).toBe(false);
        // Distinct reverse markers pass the shape's key uniqueness check but
        // equality indexing must still reject two weights for the same slot.
        for (const reverse of [undefined, true])
          expect(
            check({
              ...certificate,
              rows: [...certificate.rows, { ...certificate.rows[0], reverse }],
            }),
          ).toBe(false);
      }
    }),
    { numRuns: 30, seed: 22807 },
  );
});

// Removing the reconstruction-refusal guard must not turn an off-grid pin
// into an exception. Coordinated source edits bypass stale-source rejection.
test("certificate reconstruction rejects half-tick pins only on its own axis", () => {
  fc.assert(
    fc.property(scene, (facts) => {
      for (const axis of ["x", "y"] as const)
        for (const movedAxis of ["x", "y"] as const)
          for (const shift of [-1, -0.5, 0, 0.5, 1]) {
            const { input, certificate } = fixture(facts, axis);
            const pins = input.pins.map((pin) => ({
              ...pin,
              at: [
                pin.at[0] + (movedAxis === "x" ? shift / 64 : 0),
                pin.at[1] + (movedAxis === "y" ? shift / 64 : 0),
              ] as const,
            }));
            // Both pins move equally, so their positive weighted residual
            // p*delta/q is unchanged. Only checked-axis grid validity varies.
            expect(
              checkStatedCertificate({ ...input, pins }, [], {
                ...certificate,
                source: { ...certificate.source, pins },
              }),
            ).toBe(movedAxis !== axis || Number.isInteger(shift));
          }
    }),
    { numRuns: 30, seed: 22808 },
  );
});
