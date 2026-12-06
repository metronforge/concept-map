import { expect, test } from "vitest";
import fc from "fast-check";
import { losesPreferences } from "../../../src/layout/sketch-preferences.js";
import { checkHints } from "../../../src/layout/stages/hints.js";
import { sourceFixture } from "./fixture.js";
import { resolvedFixture } from "../fixtures/map.js";

const drawings = fc.record({
  x: fc.integer({ min: 0, max: 200 }),
  y: fc.integer({ min: 0, max: 200 }),
  width: fc.integer({ min: 20, max: 100 }),
  height: fc.integer({ min: 20, max: 100 }),
  gap: fc.integer({ min: 32, max: 100 }),
});

function fixture(
  direction: "down" | "right",
  { x, y, width, height, gap }: fc.ArbitraryValue<typeof drawings>,
) {
  const source = sourceFixture();
  source.direction = direction;
  const current = resolvedFixture();
  current.direction = direction;
  current.nodes.a.box = [x, y, width, height];
  current.nodes.b.box =
    direction === "down"
      ? [x + width + gap, y, width, height]
      : [x, y + height + gap, width, height];
  current.edges.ab.path = `M${x + width / 2} ${y + height} L${x + width / 2} ${y + height + gap}`;
  const proposal = structuredClone(current);
  proposal.nodes.b.box[direction === "down" ? 1 : 0] += gap;
  proposal.edges.ab.path = `M${x + width / 2} ${y} L${x + width / 2} ${y + height + gap}`;
  return { source, current, proposal };
}

for (const direction of ["down", "right"] as const) {
  // MC/DC pair for the strength condition of honoured(). Conditions, in
  // order: strength is preferred, kind is a relation or same-rank group,
  // the verdict holds, the verdict has a path, the path is defined. All true
  // vs the same with only the strength false (a required group).
  // Removing the strength guard would protect required groups here too.
  test(`${direction}: only preferred groups veto a sketch that breaks their rank`, () => {
    fc.assert(
      fc.property(drawings, (drawing) => {
        const { source, current, proposal } = fixture(direction, drawing);
        source.layout = {
          hints: [
            { kind: "sameRank", nodes: ["a", "b"], strength: "preferred" },
          ],
        };
        expect(losesPreferences(source, current, proposal)).toBe(true);
        // H pair: a rank not honoured now cannot veto this same proposal.
        expect(losesPreferences(source, proposal, proposal)).toBe(false);
        expect(losesPreferences(source, current, current)).toBe(false);
        source.layout.hints[0].strength = "required";
        expect(checkHints(source, current)[0].holds).toBe(true);
        expect(checkHints(source, proposal)[0].holds).toBe(false);
        expect(losesPreferences(source, current, proposal)).toBe(false);
      }),
      { numRuns: 30, seed: 229 },
    );
  });

  // MC/DC pair for the kind condition of honoured(), same order as above:
  // all true vs the same with only the kind false (a side preference).
  // Removing the kind guard would wrongly let a lost side preference veto.
  test(`${direction}: losing a side preference does not veto a sketch like losing a rank does`, () => {
    fc.assert(
      fc.property(drawings, (drawing) => {
        const { source, current, proposal } = fixture(direction, drawing);
        source.layout = {
          hints: [
            { kind: "sameRank", nodes: ["a", "b"], strength: "preferred" },
          ],
        };
        expect(losesPreferences(source, current, proposal)).toBe(true);
        source.layout.hints = [
          {
            kind: "side",
            edge: "ab",
            end: "from",
            side: "bottom",
            strength: "preferred",
          },
        ];
        // The current path starts at a's bottom; the proposal starts at its top.
        expect(checkHints(source, current)[0].holds).toBe(true);
        expect(checkHints(source, proposal)[0].holds).toBe(false);
        expect(losesPreferences(source, current, proposal)).toBe(false);
      }),
      { numRuns: 30, seed: 229 },
    );
  });
}
