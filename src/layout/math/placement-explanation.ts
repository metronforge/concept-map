/** Explanations of a contradiction in the placement state, with none of
 * the rows to spare. Built only when placement fails. */
import {
  createPlacementState,
  insertGroup,
  type Explanation,
  type PlacementRow,
} from "./placement-state.js";
import { solve } from "./placement-solve.js";

function contradiction(
  coordinates: readonly string[],
  rows: readonly PlacementRow[],
): Explanation | null {
  const step = insertGroup(createPlacementState(coordinates), {
    id: "explain",
    strength: "required",
    rows,
  });
  if (step.kind === "contradiction") return step.explanation;
  const solution = solve(step.state);
  return solution.kind === "contradiction" ? solution.explanation : null;
}

/** Shrink an explanation to rows that contradict each other with none to
 * spare: drop each row in turn and keep it out while the rest still
 * contradict (the deletion filter for an irreducible infeasible subsystem).
 * Callers act on the rows an explanation names, so spare rows mislead. */
export function minimalExplanation(
  coordinates: readonly string[],
  rows: readonly PlacementRow[],
  explanation: Explanation,
): Explanation {
  const byId = new Map(rows.map((row) => [row.id, row]));
  let kept = [...new Set(explanation.map(({ row }) => row))];
  let best = explanation;
  for (const id of [...kept]) {
    const trial = kept.filter((row) => row !== id);
    const found = contradiction(
      coordinates,
      trial.map((row) => byId.get(row)!),
    );
    if (!found) continue;
    kept = trial;
    best = found;
  }
  return best;
}
