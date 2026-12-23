# ADR 0018: a state panel for flow hops

Status: accepted in outline for 0.9.4 (author, 23 Dec 2026). Field names and
the look of the panel wait for a mockup on the GCD example.

## Context

An algorithm is understood through its variables changing: `a = 18, b = 12,
r = 6`. Today values can only be written into step text and log lines, where
the reader has to compare them by eye. The GCD example shows the gap.

## Decision

1. **Variables are declared up front.** A scenario lists its variables in
   order. The panel has one row for each from the start, so it does not jump
   while the scenario plays. A variable without a value yet has an empty row.
   A hop that sets an undeclared variable is an error.
2. **Values are simple.** A value is a number, a string, a boolean or a short
   list of these. Anything structural belongs to a scene renderer, not here.
3. **The log stays.** The log tells the story; the panel shows the values.
   Neither is derived from the other.

A flow hop may carry the values it changes, as they are **after** the hop. The
state after hop k is the fold of hops 1 to k: one pure function, shared by
server rendering and the player. Going back, switching scenarios and replaying
compute it again and keep no state of their own.

- Values changed by the last hop are highlighted, and the previous value is
  shown on demand. Reduced motion: no transition, the highlight stays.
- The screen-reader status announces only the changed names and values.
- In step mode the panel shows the state at the end of the step's last hop.

## To settle with the mockup

- The names of the new fields in the map format.
- The longest list a row shows, and how a longer one is reported.
- Where the panel sits in a narrow layout.
- What the panel shows in whole-map mode.

## Consequences

- Format 3 gains optional fields; maps without them do not change.
- After the 1.0 freeze, new value types and optional fields can still be added
  if they leave existing maps valid. Renaming a field or changing its meaning
  needs a new major version, so names and rules are checked before the freeze.
