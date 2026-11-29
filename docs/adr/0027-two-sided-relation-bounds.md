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
