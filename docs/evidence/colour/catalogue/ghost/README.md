# Local ghost paint

Reproduce from the repository root:

```sh
npm run build
node scripts/colour-ghost-catalogue.mjs
node scripts/colour-ghost-catalogue.mjs --check
```

The script first checks the opaque catalogue for freshness. It reads its local
JSON theme blocks and the library CSS, then writes one report per local theme
and host context. Input report and CSS hashes identify the measured sources.
The `--check` mode compares reports without writing files. Changed opacity is
read from CSS; changed paint formulas stop generation for review.

- `defaults/{light,dark}.md`: ghost marks using the library fallback layer.
- `examples/<name>/{local,comparison}-{light,dark}.md`: the same host contexts
  as the opaque catalogue. Lane rows use the lanes declared in each map.
- `summary.md`: measured marks and floor/order defects for each report.

The 36 reports contain 198 measured mark cases and 396 floor/order checks.
A mark case is a role and background combination, not a scenario visit or a
count of visible objects. In particular, node tag roles are measured even in
maps without tags. Light and dark repeat the same colours because these local
hosts have no dark overrides. They are not independent colour samples.

Opacity composites encoded sRGB channels before calculating WCAG luminance:
`paint = opacity * foreground + (1 - opacity) * background`. The tables retain
fractional channels without rounding to hex. Normal node text uses node fill;
ghost node text uses the background-coloured ghost rectangle. Node strokes
are measured on both sides: against node fill inside (background for ghosts)
and map background outside. Normal lane text uses the 6% layer tint; a ghost
lane has no fill, so its text is measured against map background. Ghost edge
strokes are measured against map background. Text floors are 2:1 and stroke
floors 1.3:1. Each row also checks `ghost < normal` with unrounded ratios.
The vision model column is absent because these are luminance checks, not
pair-distance checks under simulated vision.

Ghost tag text misses the floor in 36 of 36 local report contexts: its ratio
is 1.525534804 against white, below 2:1. It is one repeated role colour, not
36 different failing colours. No other measured floor fails (36 of 198 marks
fail), and all 198 ghost-versus-normal comparisons pass. These findings add
to the opaque checker findings; they do not change checker thresholds or CSS.

This is a partial source inventory, not a browser cascade or raster capture.
It measures stable basic ghost node, edge and lane roles in isolation on the
map surface. It does not claim that every combination is reachable in a
scenario. Edges or outer strokes over lane fills and other overlapping marks,
frame and lane borders, highlighted or failure overrides, transitions, current
fills and the `normal <= current` half of the order remain unmeasured here.
Book ghosts require the book's own CSS, so are not inferred from library CSS.
APCA and the remaining surfaces still need their own inventory before drawing
cross-catalogue patterns or choosing generator adjustments.
