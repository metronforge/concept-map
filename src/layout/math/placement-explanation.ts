/** Explanations of a contradiction in the placement state, with none of
 * the rows to spare. Built only when placement fails. */
import {
  createPlacementState,
  insertGroup,
  type Explanation,
  type PlacementRow,
  type PlacementState,
} from "./placement-state.js";
import { solve } from "./placement-solve.js";
import { differenceContradicts } from "./difference-check.js";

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

/** Rows in explanation order. Rows before the block under test are decided:
 * the kept ones sit in `prefix`, inserted once. The prefix contradicts its
 * own equalities only once every row of an explanation is in it. */
interface Filter {
  readonly rows: readonly PlacementRow[];
  readonly dropped: boolean[];
  readonly kept: PlacementRow[];
  prefix: PlacementState | "contradiction";
}

/** Whether the kept prefix with the undecided rows from `from` on still
 * contradicts itself. */
function contradicts(filter: Filter, from: number): boolean {
  if (filter.prefix === "contradiction") return true;
  const rest = filter.rows.filter((_, i) => i >= from && !filter.dropped[i]);
  // Difference rows alone: a positive cycle answers without the simplex.
  const quick = differenceContradicts([...filter.kept, ...rest]);
  if (quick !== undefined) return quick;
  const step = insertGroup(filter.prefix, {
    id: "explain",
    strength: "required",
    rows: rest,
  });
  return (
    step.kind === "contradiction" || solve(step.state).kind === "contradiction"
  );
}

/** The deletion filter over rows [from, to), in order. When the rest still
 * contradicts without the whole block, dropping its rows one by one would
 * succeed at every step, so the block goes at once; otherwise halve it. */
function deleteBlock(filter: Filter, from: number, to: number): void {
  if (contradicts(filter, to)) {
    for (let i = from; i < to; i++) filter.dropped[i] = true;
    return;
  }
  if (to - from > 1) {
    const middle = (from + to) >> 1;
    deleteBlock(filter, from, middle);
    deleteBlock(filter, middle, to);
    return;
  }
  if (filter.prefix === "contradiction") return;
  filter.kept.push(filter.rows[from]!);
  const kept = insertGroup(filter.prefix, {
    id: "explain",
    strength: "required",
    rows: [filter.rows[from]!],
  });
  filter.prefix = kept.kind === "accepted" ? kept.state : kept.kind;
}

/** Shrink an explanation to rows that contradict each other with none to
 * spare: drop each row in turn and keep it out while the rest still
 * contradict (the deletion filter for an irreducible infeasible subsystem).
 * Blocks of rows are dropped together when they can be, which gives the
 * same rows as dropping them one at a time with fewer solves.
 * Callers act on the rows an explanation names, so spare rows mislead. */
export function minimalExplanation(
  coordinates: readonly string[],
  rows: readonly PlacementRow[],
  explanation: Explanation,
): Explanation {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const ids = [...new Set(explanation.map(({ row }) => row))];
  const filter: Filter = {
    rows: ids.map((id) => byId.get(id)!),
    dropped: ids.map(() => false),
    kept: [],
    prefix: createPlacementState(coordinates),
  };
  if (ids.length > 1) {
    deleteBlock(filter, 0, Math.ceil(ids.length / 2));
    deleteBlock(filter, Math.ceil(ids.length / 2), ids.length);
  }
  if (!filter.dropped.includes(true)) return explanation;
  const kept = filter.rows.filter((_, i) => !filter.dropped[i]);
  const found = contradiction(coordinates, kept);
  if (!found) throw new Error("Inconsistent explanation");
  return found;
}
