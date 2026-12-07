import type { StatedHint, UnsupportedHint } from "./types.js";
import { isStatedRelation } from "./problem.js";
import type { StatedInput, StatedOutcome } from "./relations/stated-solve.js";
import { placeStated } from "./relations/stated-solve.js";
import { StatedRelationsError } from "./stated-errors.js";

export type RelationHint = Extract<
  StatedHint,
  { kind: "sameRank" | "relation" | "align" | "between" | "equalSpacing" }
>;
type Failure = Exclude<StatedOutcome, { status: "placed" }>;

const describe = (outcome: Failure) =>
  outcome.status === "grid"
    ? `Stated equalities have no solution on the 1/64 grid on ${outcome.axis}: ${outcome.paths.join(", ")}`
    : outcome.status === "contradiction"
      ? `Stated relations contradict each other on ${outcome.certificate.axis}: ${outcome.paths.join(", ")}`
      : outcome.status === "branch"
        ? `Stated relations conflict with the engine's order on ${outcome.axis}: ${outcome.paths.join(", ")}`
        : `Stated relations were not placed on ${outcome.axis}: ${outcome.reason}`;

function solve(input: StatedInput, hints: RelationHint[]) {
  return placeStated(
    {
      ...input,
      sameRank: hints.flatMap((h) => (h.kind === "sameRank" ? [h] : [])),
    },
    hints.filter(isStatedRelation),
  );
}

/** Required geometry first, then conditional hints in source order. Each
 * solve starts from the same input, so a rejected hint leaves neither axis. */
export function selectRelations(input: StatedInput, hints: RelationHint[]) {
  const accepted = hints.filter((h) => h.strength === "required");
  let placed = solve(input, accepted);
  if (placed.status !== "placed")
    throw new StatedRelationsError({
      status: placed.status,
      paths: "paths" in placed ? placed.paths : [],
      certificate:
        placed.status === "contradiction" ? placed.certificate : undefined,
      message: describe(placed),
    });
  const unsupported: UnsupportedHint[] = [];
  for (const hint of hints) {
    if (hint.strength !== "preferred") continue;
    const candidate = solve(input, [...accepted, hint]);
    if (candidate.status === "placed") {
      accepted.push(hint);
      placed = candidate;
    } else
      unsupported.push({
        ...hint,
        reason:
          candidate.status === "contradiction" ||
          candidate.status === "grid" ||
          (candidate.status === "branch" && candidate.preferenceConflict)
            ? "contradiction"
            : "undecided",
        conflicts: candidate.status === "undecided" ? [] : candidate.paths,
      });
  }
  const boxes = Object.fromEntries(
    Object.entries(placed.boxes).map(([id, b]) => [
      id,
      [...b] as [number, number, number, number],
    ]),
  );
  return { accepted, unsupported, boxes };
}
