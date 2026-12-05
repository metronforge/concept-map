import { expect, test } from "vitest";
import fc from "fast-check";
import { validateReferences } from "../../../src/schema/references";
import { sourceFixture } from "./fixture";

const repeatedSides = fc.record({
  edge: fc.constantFrom(...Object.keys(sourceFixture().edges)),
  end: fc.constantFrom("from" as const, "to" as const),
  sides: fc.uniqueArray(
    fc.constantFrom(
      "top" as const,
      "right" as const,
      "bottom" as const,
      "left" as const,
    ),
    { minLength: 2, maxLength: 2 },
  ),
  repeats: fc.integer({ min: 2, max: 6 }),
});

test("required side repeats accept agreement and name the conflicting pair", () => {
  fc.assert(
    fc.property(repeatedSides, ({ edge, end, sides, repeats }) => {
      const map = sourceFixture();
      const hint = {
        kind: "side" as const,
        edge,
        end,
        side: sides[0],
        strength: "required" as const,
      };
      // Conflict decision (prior side exists, side differs): (0, 1) -> false.
      map.layout = { hints: [hint] };
      expect(() => validateReferences(map)).not.toThrow();

      // (1, 0) -> false: a prior required side may agree with this one.
      map.layout.hints = Array.from({ length: repeats }, () => ({ ...hint }));
      expect(() => validateReferences(map)).not.toThrow();

      // (1, 1) -> true completes both MC/DC independence pairs.
      map.layout.hints.push({ ...hint, side: sides[1] });
      expect(() => validateReferences(map)).toThrowError(
        new Error(
          `Contradictory required sides: layout.hints[${repeats - 1}] and layout.hints[${repeats}] for ${edge}.${end} (${sides[0]}, ${sides[1]})`,
        ),
      );
    }),
  );
});
