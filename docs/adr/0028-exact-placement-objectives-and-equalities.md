# ADR 0028: exact placement objectives and linear equalities

Status: accepted; implemented in [PR #120](https://github.com/metronforge/concept-map/pull/120).

## Context

The compact feasible relation solution can leave arrows bent despite room
to move boxes. Midpoint and equal-spacing derivations also need explicit
relations whose answers can be checked, rather than trusted calculations.

## Decision

Minimise weighted absolute differences between arrow centres on the 1/64
coordinate grid. Use the Gansner auxiliary-variable reduction to turn these
terms into weighted lengths, then solve the resulting min-cost flow. Check
feasibility and an exact dual certificate independently: integer flows and
slopes must balance and the primal and dual objective values must agree.
This certifies the axis objective, not the quality of the routed drawing.

Round a half-tick centre offset toward minus infinity before optimisation.
This preserves integer constraints and the exact certificate, with at most
half a tick (1/128 drawing unit) of centre error. It follows the rounding
choice in [issue #69](https://github.com/metronforge/concept-map/issues/69)
and ADR 0025, rather than introducing off-grid output coordinates.

Use exact rational elimination for internal integer linear equalities.
Independently check determined values, free directions, or a contradiction.
When combining them with a difference system, substitute only coordinates
fixed by two-sided bounds (ADR 0027). Free difference coordinates keep the
combined result underdetermined even if the remaining equalities can be solved.

For a derived position, first solve and check the exact relation
`n * position = (n - k) * a + k * b`. Then round its rational answer to the
1/64 grid using integer division, ties toward minus infinity. The derived
position checker separately recomputes that rounded value from the checked
supporting placement. Derivation adds no constraint that fixes a free box.

Keep a placement or route candidate only when the safety checks accept it;
preserve required pins and the engine fallback. Prefer fewer bends among safe
alternatives. The later sketch policy is recorded in ADR 0029.

## Consequences

The optimiser and equality solver need no general linear-programming dependency.
Their proofs use exact arithmetic; browser contact checks still use the
measurement bands of ADR 0025. Exact equality intermediates do not change the
coordinate grid, map format or public API. The recorded
[equality comparison](https://github.com/metronforge/concept-map/blob/022bff7/docs/evidence/solver-2/linear-equalities-layout.json)
found identical derived drawings and quality reports before and after the
equality change. General mixed linear systems remain separate work.
