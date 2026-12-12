import { expect, it } from "vitest";
import fc from "fast-check";
import {
  createPlacementState,
  insertGroup,
  type Explanation,
  type PlacementRow,
} from "../../../../src/layout/math/placement-state.js";
import { solve } from "../../../../src/layout/math/placement-solve.js";
import { minimalExplanation } from "../../../../src/layout/math/placement-explanation.js";

const coordinates = ["a", "b", "c", "d"];

function contradiction(rows: readonly PlacementRow[]): Explanation | null {
  const step = insertGroup(createPlacementState(coordinates), {
    id: "explain",
    strength: "required",
    rows,
  });
  if (step.kind === "contradiction") return step.explanation;
  const solution = solve(step.state);
  return solution.kind === "contradiction" ? solution.explanation : null;
}

/** The plain deletion filter: drop one row at a time while the rest still
 * contradict, keeping the explanation of the last smaller set. */
function oneByOne(
  rows: readonly PlacementRow[],
  explanation: Explanation,
): Explanation {
  const byId = new Map(rows.map((row) => [row.id, row]));
  let kept = [...new Set(explanation.map(({ row }) => row))];
  let best = explanation;
  for (const id of [...kept]) {
    const trial = kept.filter((row) => row !== id);
    const found = contradiction(trial.map((row) => byId.get(row)!));
    if (!found) continue;
    kept = trial;
    best = found;
  }
  return best;
}

const show = (explanation: Explanation) =>
  explanation.map(({ row, weight }) => [
    row,
    `${weight.numerator}/${weight.denominator}`,
  ]);

const row = fc
  .record({
    relation: fc.constantFrom("ge", "ge", "ge", "eq"),
    terms: fc.uniqueArray(
      fc.tuple(
        fc.constantFrom(...coordinates),
        fc.constantFrom(-2n, -1n, 1n, 2n),
      ),
      { minLength: 1, maxLength: 3, selector: ([c]) => c },
    ),
    bound: fc.bigInt({ min: -6n, max: 6n }),
  })
  .map((r) => r as Omit<PlacementRow, "id">);

it("names the same rows with the same weights as dropping one row at a time", () => {
  fc.assert(
    fc.property(fc.array(row, { minLength: 2, maxLength: 24 }), (drawn) => {
      const rows = drawn.map((r, i) => ({ ...r, id: `r${i}` }));
      const explanation = contradiction(rows);
      fc.pre(explanation !== null);
      expect(show(minimalExplanation(coordinates, rows, explanation!))).toEqual(
        show(oneByOne(rows, explanation!)),
      );
    }),
    { numRuns: 300 },
  );
});
