# ADR 0027: determined coordinates need two-sided bounds

Status: accepted; implemented in [PR #114](https://github.com/metronforge/concept-map/pull/114).

## Context

A compact feasible placement need not be unique. A lower-bound path from an
anchor explains why a box cannot move further back, but does not prove that
it cannot move forward. The original status table in ADR 0025 did not make
that distinction.

## Decision

In relation explanations, a coordinate is determined only when its finite
lower and upper bounds coincide. The system is determined only when every
coordinate is determined. This amends the meaning of determined in ADR 0025;
the compact-placement solver's older result remains a placement witness,
not a claim of uniqueness.

Use two opposite tight paths as the witness: one from the fixed origin to
the coordinate proves its lower bound; one back to the origin proves its
upper bound. The independent checker resolves source relations and sums their
gaps. For a finite interval, feasible placements attain both ends. A missing
bound has a feasible placement and a group that can move without limit in
that direction. An underdetermined result includes a checked nonzero shift;
a contradiction includes a checked positive cycle.

Judge relations in source order as adding information, redundant, or
contradictory; stop at the first contradiction. Update paths incrementally,
while checking bounds and witnesses independently of that update machinery.

## Consequences

Diagnostics distinguish a fixed coordinate from an arbitrary compact choice,
even when a movable coordinate has bounds on both sides. Substitution into
later equalities may use only coordinates fixed by both bounds. This is an
internal explanation contract; package exports, map syntax and drawings do
not change.

## Caller audit and naming proposal

The current internal vocabulary has two meanings of `determined`:

- `relations/solve.ts` returns it when every variable has an origin path.
  `relations/check.ts` checks feasibility and tight lower-bound chains, not
  upper bounds. For example, with `a = 0` and `b >= a + 2`, the compact
  candidate is `b = 2`, but `b = 3` is also feasible.
- `relations/explain.ts` classifies uniqueness from `relationBounds` and uses
  a movable witness when bounds differ. `checkRelationBoundStatus` in
  `relations/check-witness.ts` independently checks that classification.

Callers of `solveRelations` use its candidate semantics as follows (paths are
under `src/layout`):

| Callers                                                                      | Use of the result                                                                                                                                            |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `relations/align.ts`, `align-layout.ts`, `align-lanes.ts` through `apply.ts` | Apply a checked anchored candidate; reject an unexpected free shift. Restoring unforced engine positions can move coordinates, so success is not uniqueness. |
| `relations/optimise.ts`                                                      | Gate optimization on an anchored candidate, then independently certify the axis objective; it can change the candidate.                                      |
| `relations/sketch-order.ts`, `sketch-placement.ts`                           | Test for contradiction, and check cycles before dropping sketch relations; neither uses the compact status as fixedness.                                     |
| `relations/linear-differences.ts`                                            | Test for contradiction, then substitute only coordinates fixed by two-sided bounds.                                                                          |

The successful `determined` tags in `AlignedBoxes` and `AlignmentCandidate`
(`relations/apply.ts`, `same-rank-outcome.ts`, `same-rank.ts`) propagate usable
placement or routing outcomes. They do not certify unique geometry. Separately,
`relations/joint-reduction.ts` checks two-sided bounds before eliminating fixed
coordinates. The linear equality and mixed-system solvers use their own
uniqueness certificates; they must not inherit the compact solver's meaning.
These types and functions are internal, not package exports.

**Proposed internal naming correction:** split candidate and explanation status
types. Rename the compact solver's anchored `determined` outcome to `anchored`
and successful applied/aligned outcomes to `placed`; retain `determined` for
checked uniqueness. Update their checkers and callers together in a separate
internal refactor. This is a proposal, not a change to current tags, map syntax,
public diagnostics or API semantics. No caller audited here needs uniqueness
from the compact candidate, so this documentation change requires no runtime fix.
