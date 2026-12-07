import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { check, layout } from "../../../src/layout/index.js";
import { parseMap } from "../../../src/layout/check.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";
import { monotoneCases } from "./monotone-fixtures.js";

// Monotonicity of required hints (#275): if a map M with one extra required
// hint C is placed, M alone has a valid drawing, so layout(M) must succeed
// and its drawing must satisfy every required hint of M.

type Hint = Record<string, unknown>;
const engines = { dagre: dagreEngine, elk: elkEngine };

const source = (labels: Record<string, string>, hints: Hint[]) => {
  const ids = Object.keys(labels);
  return {
    format: 3,
    id: "monotone",
    title: "Monotone",
    direction: "down",
    layers: { main: { label: "Main" } },
    nodes: Object.fromEntries(
      ids.map((id) => [id, { label: labels[id], layer: "main" }]),
    ),
    edges: {},
    layout: { hints: hints.map((h) => ({ ...h, strength: "required" })) },
    scenarios: [
      {
        id: "s",
        label: "S",
        steps: [{ id: "one", title: "One", text: "", show: ids }],
      },
    ],
  };
};

type Outcome =
  | { placed: true; required: number; holding: number; hard: number }
  | { placed: false; failure: string };

async function place(
  labels: Record<string, string>,
  hints: Hint[],
  engine: keyof typeof engines,
): Promise<Outcome> {
  const map = source(labels, hints);
  try {
    const drawing = await layout(map, engines[engine], { strict: true });
    const report = check(parseMap(map), drawing);
    const required = report.constraints.filter(
      (c) => c.strength === "required",
    );
    return {
      placed: true,
      required: required.length,
      holding: required.filter((c) => c.holds).length,
      hard: report.hard,
    };
  } catch (error) {
    const status = (error as { data?: { status?: string } }).data?.status;
    return {
      placed: false,
      failure: status ?? (error as Error).message,
    };
  }
}

/** Failure classes that are open issues; anything else fails the property. */
const knownFailures: Record<string, number> = {
  // No grid placement found: the sparse `between` lattices and missing grid
  // contradictions of #275, open until the decision on the lattice.
  undecided: 275,
  // The engine order still acts as a hard row for some `between` maps.
  branch: 299,
  // A required pin with no room for the node the engine put before it.
  "Internal cross-axis separation contradiction": 298,
};

const labels = { a: "Alpha", b: "Beta", c: "Middle node", d: "D" };
const ids = Object.keys(labels);
const pick = (k: number) =>
  fc.shuffledSubarray(ids, { minLength: k, maxLength: k });
const hint: fc.Arbitrary<Hint> = fc.oneof(
  fc
    .record({
      n: pick(1),
      x: fc.integer({ min: 4, max: 80 }),
      y: fc.constantFrom(40, 120),
    })
    .map(({ n, x, y }) => ({ kind: "pin", node: n[0], at: [x * 10, y] })),
  fc
    .record({
      n: pick(3),
      den: fc.integer({ min: 2, max: 12 }),
      num: fc.integer({ min: 1, max: 11 }),
    })
    .filter(({ den, num }) => num < den)
    .map(({ n, den, num }) => ({
      kind: "between",
      node: n[0],
      of: [n[1], n[2]],
      at: [num, den],
      axes: ["x"],
    })),
  pick(2).map((n) => ({ kind: "align", nodes: n, same: "y" })),
  fc
    .record({
      n: pick(2),
      side: fc.constantFrom("left", "right", "above", "below"),
    })
    .map(({ n, side }) => ({ kind: "relation", node: n[0], side, of: n[1] })),
  pick(3).map((n) => ({ kind: "equalSpacing", nodes: n, axis: "x" })),
);

describe("removing a required hint keeps a map placeable", () => {
  for (const engine of ["dagre", "elk"] as const)
    for (const seed of [275, 276])
      it(`${engine}, seed ${seed}`, async () => {
        const open: string[] = [];
        await fc.assert(
          fc.asyncProperty(
            fc.array(hint, { minLength: 1, maxLength: 3 }),
            hint,
            async (base, extra) => {
              const larger = await place(labels, [...base, extra], engine);
              if (!larger.placed) return true;
              const smaller = await place(labels, base, engine);
              if (!smaller.placed) {
                if (!(smaller.failure in knownFailures)) return false;
                open.push(smaller.failure);
                return true;
              }
              return smaller.hard === 0 && smaller.holding === smaller.required;
            },
          ),
          { numRuns: 100, seed },
        );
        // Known failures are allowed only in the classes listed above.
        for (const failure of open)
          expect(knownFailures).toHaveProperty([failure]);
      }, 120_000);
});

describe("recorded counterexamples", () => {
  for (const c of monotoneCases) {
    const title = `${c.engine}: ${c.name}`;
    it(`${title}: the map with the extra hint is placed and satisfies the map`, async () => {
      const larger = await place(c.nodes, [...c.base, c.extra], c.engine);
      expect(larger).toMatchObject({ placed: true, hard: 0 });
      if (larger.placed) expect(larger.holding).toBe(larger.required);
    });
    // Expected to fail until the named issue is fixed; it.fails turns red then.
    it.fails(
      `${title}: the map alone is placed (open, #${c.issue})`,
      async () => {
        expect(await place(c.nodes, c.base, c.engine)).toMatchObject({
          placed: true,
          hard: 0,
        });
      },
    );
  }
});
