# ADR 0040: Right-angled arrows are a shared routing stage

Status: accepted by the author on 26 Dec 2026. Slants and overlapping returns obscure the flow.

A format 3 source map may set `layout.routing: "right-angled"` with or without hints. The library loads the same channel stage on demand after any engine. Engine-specific routing duplicates rules and leaves custom engines out. Without the field, layouts stay byte-identical. Resolved maps and hand geometry keep their routes.

Use only horizontal and vertical runs and attach circle and diamond ends to their outlines. The channel stage accepts nonrectangular obstacles internally. At the default text size, leave 8 units from boxes including the arrow's own boxes beyond its terminal runs, 6 from corners (use the midpoint on shorter sides), 12 between tracks for the same pair of boxes and 6 for other tracks, and 4 from the viewport. Scale these distances with text and prefer straighter tracks for the main path. Limit detour to 3 except for loops and returns.

Try engine positions first, then move whole rows or columns while preserving required pins, stated relations, lanes, alignment and order. Sideways moves to remove bends also preserve these constraints. Relax detour, then area, with at most 35% area growth per map and 15% across the six examples. Keep the ordinary drawing if a candidate fails the room, hard-defect, crossing or shared-line checks. For opted-in maps, `check()` lists fallback slants as `lines.slanted` outside the hard count.
