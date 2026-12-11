import { afterEach, expect, test, vi } from "vitest";
import fc from "fast-check";
import { solveAxis } from "../../../src/layout/relations/stated-axis.js";
import type { AxisSearch } from "../../../src/layout/relations/stated-axis.js";
import * as support from "../../../src/layout/relations/stated-support.js";
import type {
  Box,
  CertificateRow,
  StatedInput,
} from "../../../src/layout/relations/stated-types.js";

const scene = fc.record({
  start: fc.integer({ min: -4096, max: 4096 }),
  size: fc.integer({ min: 1, max: 128 }),
  gap: fc.integer({ min: 1, max: 64 }),
});
type Facts = typeof scene extends fc.Arbitrary<infer T> ? T : never;
type Axis = "x" | "y";

function search(f: Facts, axis: Axis, engineConflict: boolean): AxisSearch {
  const box = (n: number): Box =>
    axis === "x"
      ? [n / 64, 0, f.size / 64, f.size / 64]
      : [0, n / 64, f.size / 64, f.size / 64];
  const b = f.start + 4 * f.size;
  const input: StatedInput = {
    boxes: { a: box(f.start), b: box(b) },
    direction: axis === "x" ? "right" : "down",
    lanes: [],
    sameRank: [],
    pins: engineConflict
      ? [
          {
            node: "b",
            path: "pin.b",
            at:
              axis === "x"
                ? [(b + f.size / 2) / 64, f.size / 128]
                : [f.size / 128, (b + f.size / 2) / 64],
          },
        ]
      : [],
    rankGap: 0,
    crossGap: 0,
  };
  return {
    accepted: [],
    subjects: ["a", "b"],
    deferrable: false,
    options: {
      input,
      boxes: input.boxes,
      axis,
      engine: true,
      released: new Set(),
      deferred: new Set(),
      authored: [
        {
          kind: "difference",
          relation: {
            id: "hint#0",
            from: engineConflict ? "b" : "a",
            to: "a",
            kind: "minimum",
            gap: f.gap / 64,
            ...(engineConflict ? { size: "b" } : {}),
          },
          origin: {
            path: "hint",
            axis,
            role: "relation",
            origin: "authored",
            tier: engineConflict ? "authored" : "conditional",
            strength: engineConflict ? "required" : "preferred",
          },
        },
      ],
    },
  };
}

afterEach(() => vi.restoreAllMocks());

// A positive self-bound is inconsistent only while the preference is retained.
// Reversing engine box order is source-feasible (a can move past pinned b),
// but contradicts the engine separation even after releasing a's anchor.
// Catch treating every branch as a preference conflict or admitting engine rows.
test("a real preference conflict is refused; an engine order conflict is reversed", () => {
  fc.assert(
    fc.property(scene, (facts) => {
      for (const axis of ["x", "y"] as const) {
        expect(solveAxis(search(facts, axis, false))).toMatchObject({
          status: "branch",
          axis,
          preferenceConflict: true,
        });
        // The engine order is an assumption: the placement state reverses
        // the separation on this axis instead of refusing the branch.
        const reversed = solveAxis(search(facts, axis, true));
        expect(reversed.status).toBe("placed");
        if (reversed.status === "placed")
          expect(reversed.positions.get("a")! * 64).toBeGreaterThanOrEqual(
            facts.start + 5 * facts.size + facts.gap,
          );
      }
    }),
    { numRuns: 30, seed: 22809 },
  );
});

// Check the flag's complete metadata contract at the support boundary. Keep
// model construction and solving real; replace only witness-to-metadata mapping.
// Required-only support is a controlled consumer input, not a claim that the
// real producer reaches such a branch. This supplies the otherwise masked
// strength independence pair. The mixed required/authored row also catches
// changing "every non-engine" to "some non-engine".
test("conflict flags independently require non-engine support and a preference", () => {
  const mapped = vi.spyOn(support, "supportOf");
  fc.assert(
    fc.property(scene, (facts) => {
      for (const axis of ["x", "y"] as const)
        for (const [origin, strength, expected] of [
          ["authored", "preferred", true],
          ["authored", "required", false],
          ["structural", "preferred", true],
          ["structural", "required", false],
          ["engine", "preferred", false],
          ["engine", "required", false],
        ] as const)
          for (const reversed of [false, true]) {
            const rows: CertificateRow[] = [
              {
                id: "support:fixed",
                path: "required",
                axis,
                role: "relation",
                origin: "authored",
                tier: "authored",
                strength: "required",
                kind: "bound",
                weight: `${facts.size}/1`,
              },
              {
                id: "support:varied",
                path: "varied",
                axis,
                role: "relation",
                origin,
                tier: "conditional",
                strength,
                kind: "bound",
                weight: `${facts.gap}/1`,
              },
            ];
            mapped.mockReturnValue(reversed ? rows.reverse() : rows);
            // `source` (a checked source placement, when found) is checked
            // by the source-order tests; this test covers the flag.
            const { source: _source, ...outcome } = solveAxis(
              search(facts, axis, false),
            ) as Record<string, unknown>;
            expect(outcome).toEqual({
              status: "branch",
              axis,
              paths: reversed ? ["varied", "required"] : ["required", "varied"],
              preferenceConflict: expected,
            });
          }
    }),
    { numRuns: 30, seed: 22819 },
  );
});
