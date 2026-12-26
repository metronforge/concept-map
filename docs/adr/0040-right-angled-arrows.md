# ADR 0040: Right-angled arrows are a shared routing stage

Status: proposed.

Slants and overlapping return paths obscure the flow.

## Decision

1. Set `layout.routing: "right-angled"` on a format 3 source map. Hints are optional. Without the field, the layout stays byte-identical.
2. Route after any engine, including a custom engine, using the library's channel router. Load the optional stage on demand.
3. Use horizontal and vertical segments. Attach to the actual outline on circles and diamonds. Accept nonrectangular obstacles internally.
4. Give arrows between the same boxes separate tracks at least 12 drawing units apart at the default text size. Prefer the straighter track for the main path.
5. Require 8 units of box clearance, 6 from corners (midpoint for short sides), 6 between other tracks and 4 from the viewport, scaled with text. Limit detour to 3 except loops and returns. Relax detour, then area. Fall back if these rules or the hard, crossing and shared-line checks fail. Slants are diagnostic only.
6. Try the engine positions first. Then spread whole rows or columns up to 35% more area per map and 15% for the six examples together. Preserve required pins, relations, lanes, alignment and order. Sideways moves within a row may still remove bends under the same checks.
7. Leave resolved maps and hand geometry untouched.

## Alternatives and consequences

Engine-specific routing would leave custom engines out and duplicate rules. Always routing orthogonally would change existing drawings. Trying the shared stage only by request keeps those drawings stable and lets the checker explain a fallback.
