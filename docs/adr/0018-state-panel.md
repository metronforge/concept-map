# ADR 0018: a state panel for flow hops

Status: accepted for 0.9.4 (author, 23 Dec 2026, on a mockup of the GCD
example).

## Context

An algorithm is understood through its variables changing: `a = 18, b = 12,
r = 6`. Today values can only be written into step text and log lines, where
the reader has to compare them by eye. The GCD example shows the gap.

## Decision

1. **Variables are declared up front.** A scenario lists the names of its
   variables in order, in `variables`. The panel has one row for each from the
   start, so it does not jump while the scenario plays. A variable without a
   value yet has an empty row. A hop that sets an undeclared variable is an
   error.
2. **Values are simple.** A value is a number, a string, a boolean or a short
   list of these. A list holds at most 12 values and wraps; a longer one is an
   error. Anything structural belongs to a scene renderer, not here.
3. **The log stays.** The log tells the story; the panel shows the values.
   Neither is derived from the other.

A flow hop may carry the values it changes in `set`, as they are **after** the
hop: `"set": { "a": 18, "b": 12 }`. The state after hop k is the fold of hops 1
to k: one pure function, shared by server rendering and the player. Going back,
switching scenarios and replaying compute it again and keep no state of their
own.

- Changed values are highlighted, and the previous value is shown on demand.
  In step mode this covers everything the step changed: the last hop of a loop
  is often a test that changes nothing. In whole-map mode it covers one hop.
  Reduced motion: no transition, the highlight stays.
- The screen-reader status announces only the changed names and values.
- In step mode the panel shows the state at the end of the step's last hop. In
  whole-map mode it follows the animation: empty before the first hop, the
  final values at the end. Replay clears it.
- The panel stands above the step buttons at every width, so on a phone the
  values and the button for the next step are seen together.

## Consequences

- Format 3 gains optional fields; maps without them do not change.
- After the 1.0 freeze, new value types and optional fields can still be added
  if they leave existing maps valid. Renaming a field or changing its meaning
  needs a new major version, so names and rules are checked before the freeze.
