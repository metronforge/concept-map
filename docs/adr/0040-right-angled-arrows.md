# ADR 0040: Right-angled arrows are a shared routing stage

Status: proposed.

## Context

Slanted arrows and overlapping return paths can make a map hard to follow. An engine's routing preferences should not determine which maps can use orthogonal routes.

## Decision

1. Set `layout.routing: "right-angled"` on a format 3 source map. Hints are optional. Without the field, the layout stays byte-identical.
2. Route after any engine, including a custom engine, using the library's channel router. Load the optional stage on demand.
3. Use horizontal and vertical segments. Attach to the actual outline on circles and diamonds. Accept nonrectangular obstacles internally.
4. Give arrows between the same boxes separate tracks at least 12 drawing units apart at the default text size. Prefer the straighter track for the main path.
5. Keep the ordinary drawing if routing fails or makes more hard defects. For opted-in maps, `check()` lists slanted arrows as `lines.slanted`, outside the hard count.
6. Keep boxes in place unless a sideways move within a row (column for a rightward map) removes bends without increasing hard defects, crossings or shared line length. Keep all pins, stated relations, lanes and order within the row.
7. Leave resolved maps and hand geometry untouched.

## Alternatives and consequences

Engine-specific routing would leave custom engines out and duplicate rules. Always routing orthogonally would change existing drawings. Trying the shared stage only by request keeps those drawings stable and lets the checker explain a fallback.
