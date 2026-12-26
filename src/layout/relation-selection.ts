import type { LayoutResult, StatedHint, UnsupportedHint } from "./types.js";
import { isStatedRelation } from "./problem.js";
import type { StatedInput, StatedOutcome } from "./relations/stated-solve.js";
import { placeStated } from "./relations/stated-solve.js";
import { StatedRelationsError } from "./stated-errors.js";
import type { CrossingRefusal, RouteInspection } from "./same-rank-outcome.js";

export type Route = (
  boxes: LayoutResult["nodes"],
  preferred?: boolean,
) => CrossingRefusal & {
  result: LayoutResult;
  conflicts: RouteInspection;
};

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

export function solve(input: StatedInput, hints: RelationHint[]) {
  return placeStated(
    {
      ...input,
      sameRank: hints.flatMap((h) => (h.kind === "sameRank" ? [h] : [])),
    },
    hints.filter(isStatedRelation),
  );
}

type Placed = Extract<StatedOutcome, { status: "placed" }>;

/** Give each routing attempt its own mutable copy of the solved boxes. */
export function routeBoxes(placed: Placed): LayoutResult["nodes"] {
  return Object.fromEntries(
    Object.entries(placed.boxes).map(([id, box]) => [id, [...box]]),
  );
}

export function restore(input: StatedInput, accepted: RelationHint[]): Placed {
  const placed = solve(input, accepted);
  if (placed.status === "placed") return placed;
  throw new StatedRelationsError({
    status: placed.status,
    paths:
      "paths" in placed && placed.paths.length
        ? placed.paths
        : [...accepted, ...input.pins].map(({ path }) => path),
    certificate:
      placed.status === "contradiction" ? placed.certificate : undefined,
    message: describe(placed),
  });
}

/** Required geometry first, then conditional hints in source order. Each
 * trial starts from the same input. The last accepted prefix is retained for
 * a routing refusal. Older prefixes are reconstructed from their exact hints. */
export function selectRelations(input: StatedInput, hints: RelationHint[]) {
  const accepted = hints.filter((h) => h.strength === "required");
  let placed = restore(input, accepted);
  let previous: Placed | undefined;
  const unsupported: (UnsupportedHint & CrossingRefusal)[] = [];
  for (const hint of hints) {
    if (hint.strength !== "preferred") continue;
    const candidate = solve(input, [...accepted, hint]);
    if (candidate.status === "placed") {
      accepted.push(hint);
      previous = placed;
      placed = candidate;
    } else unsupported.push({ ...hint, ...failedPreference(input, candidate) });
  }
  return checkpointed(input, accepted, unsupported, placed, previous);
}

function failedPreference(input: StatedInput, candidate: Failure) {
  if (
    input.requireOriginalExclusion &&
    candidate.status !== "contradiction" &&
    (candidate.status !== "branch" || !candidate.selectionExcluded)
  )
    return { reason: "undecided", conflicts: [] } as const;
  const proved =
    candidate.status === "contradiction" ||
    candidate.status === "grid" ||
    (candidate.status === "branch" && candidate.preferenceConflict);
  return {
    reason: proved ? ("contradiction" as const) : ("undecided" as const),
    conflicts: candidate.status === "undecided" ? [] : candidate.paths,
  };
}

function checkpointed(
  input: StatedInput,
  accepted: RelationHint[],
  unsupported: (UnsupportedHint & CrossingRefusal)[],
  placed: Placed,
  previous: Placed | undefined,
) {
  return {
    accepted: accepted as readonly RelationHint[],
    unsupported,
    get boxes() {
      return routeBoxes(placed);
    },
    rollback() {
      const hint = accepted.at(-1);
      if (hint?.strength !== "preferred") return;
      accepted.pop();
      placed = previous ?? restore(input, accepted);
      previous = undefined;
      return hint;
    },
  };
}
