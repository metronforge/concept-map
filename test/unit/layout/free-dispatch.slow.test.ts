import { expect, test } from "vitest";
import fc from "fast-check";
import { SourceMapSchema } from "../../../src/schema.js";
import { buildProblem } from "../../../src/layout/build-problem.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import { placeWithHints } from "../../../src/layout/place-with-hints.js";
import { asPlacer } from "../../../src/layout/legacy.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { elkEngine } from "../../../src/layout/elk.js";
import type { Placer } from "../../../src/layout/ports.js";

const inputs = fc.record({
  x: fc.integer({ min: 400, max: 600 }),
  y: fc.integer({ min: 400, max: 600 }),
  aLength: fc.integer({ min: 1, max: 12 }),
  bLength: fc.integer({ min: 1, max: 12 }),
});

function source(
  direction: "down" | "right",
  { x, y, aLength, bLength }: fc.ArbitraryValue<typeof inputs>,
) {
  return SourceMapSchema.parse({
    format: 3,
    id: "free-dispatch",
    title: "Free arrow with a fixed box",
    direction,
    layers: { work: { label: "Work" } },
    nodes: {
      a: { label: "A".repeat(aLength), layer: "work" },
      b: { label: "B".repeat(bLength), layer: "work" },
    },
    edges: { ab: { from: "a", to: "b" } },
    layout: {
      hints: [{ kind: "pin", node: "a", at: [x, y], strength: "required" }],
    },
    scenarios: [
      {
        id: "all",
        label: "All",
        steps: [
          {
            id: "show",
            title: "Show",
            text: "",
            show: ["a", "b"],
            edges: ["ab"],
          },
        ],
      },
    ],
  });
}

for (const engine of [dagreEngine, elkEngine])
  for (const direction of ["down", "right"] as const)
    for (const strength of ["preferred", "required"] as const) {
      // MC/DC pair for the free arrow in composed(). Conditions, in order:
      // stated relation, required pin, preferred pin, free arrow, same-rank
      // group. With (no, yes, no, no, no) the map is not composed; adding
      // only the free arrow, (no, yes, no, yes, no), makes it composed.
      // Removing the free condition sends required pins to the sketch stage;
      // skipping free exclusion would leave ab in the second placement.
      test(`${engine.name}/${direction}/${strength}: adding a free arrow excludes its rank edge and keeps the required pin`, async () => {
        await fc.assert(
          fc.asyncProperty(inputs, async (input) => {
            const map = source(direction, input);
            for (const free of [false, true]) {
              const candidate = structuredClone(map);
              if (free)
                candidate.layout!.hints.push({
                  kind: "free",
                  edge: "ab",
                  strength,
                });
              const calls: string[][] = [];
              const adapter = asPlacer(engine);
              const placer: Placer = {
                ...adapter,
                place(problem) {
                  calls.push(problem.edges.map((edge) => edge.id));
                  return adapter.place(problem);
                },
              };
              const outcome = await placeWithHints(
                candidate,
                buildProblem(candidate, fontTableMeasurer.measure, false),
                placer,
                fontTableMeasurer,
              );
              expect(outcome.kind).toBe("placed");
              if (outcome.kind !== "placed") throw new Error(outcome.message);
              // Observe the rank input, not the checker's unknown free verdict.
              expect(calls).toEqual(free ? [["ab"], []] : [["ab"]]);
              const [x, y, width, height] = outcome.result.nodes.a;
              expect([x + width / 2, y + height / 2]).toEqual([
                input.x,
                input.y,
              ]);
              expect(outcome.unsupported).toEqual([]);
              expect(outcome.dropped ?? []).toEqual([]);
              // Exclusion affects ranking only: the returned arrow is routed.
              expect(
                outcome.result.edges.ab.points.length,
              ).toBeGreaterThanOrEqual(2);
            }
          }),
          { numRuns: 12, seed: 229 },
        );
      });
    }
