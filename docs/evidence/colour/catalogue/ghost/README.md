# Ghost paint

Reproduce from the repository root:

```sh
npm run build
node scripts/export-book-colours.mjs ../metronforge-site-dev/illustrated-playwright --check
node scripts/colour-ghost-catalogue.mjs
node scripts/colour-ghost-catalogue.mjs --check
```

The script first checks the opaque catalogue for freshness. It reads opaque JSON theme blocks and the library CSS for local reports.
Book reports use the frozen book paint blocks in `book-input/ghost-paint.json`,
whose source hash must match the book provenance. The read-only exporter and
the inventory share guards for the measured paint formulas and read opacity
from the corresponding stylesheet. No library paint rules are assumed for
the book. The exporter check needs the source checkout; inventory generation
and its `--check` mode work offline. Input report and CSS hashes identify the measured sources.
The `--check` mode compares reports without writing files. Changed opacity is
read from CSS; changed paint formulas stop generation for review.

- `defaults/{light,dark}.md`: ghost marks using the library fallback layer.
- `examples/<name>/{local,comparison}-{light,dark}.md`: the same host contexts
  as the opaque catalogue. Lane rows use the lanes declared in each map.
- `book/<map>/{light,dark}.md`: basic ghost roles for all 23 source maps,
  using the book's separate light/dark colours and declared lanes.
- `summary.md`: measured marks and floor/order defects for each report.

The 82 reports contain 798 measured mark cases and 1,596 floor/order checks:
36 local reports contain 198 marks and 46 book reports contain 600 marks.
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
APCA and the remaining surfaces still need their own inventory before drawing
cross-catalogue patterns or choosing generator adjustments.

In the book, ghost tag text misses 2:1 in 23 of 23 light reports
(1.537234864:1) and 23 of 23 dark reports (1.624761743:1). The dark
ghost node border misses 1.3:1 in 23 of 23 reports (1.288017721:1),
affecting all 164 inside/outside layer stroke cases; the light border passes
at 1.310209769:1. These are repeated role colours, not distinct failures per
object. Book light reports have 23 floor defects out of 300 measured marks;
dark reports have 187 out of 300. All 600 book ghost < normal comparisons
pass. Node text, edge strokes and lane text pass their floors in both themes.

The book reports exclude special classes such as highlighted ghosts, failure
nodes and active callouts, which override these basic rules. The frozen paint
blocks contain only selectors needed for this inventory; they are not a full
stylesheet or a claim about the browser cascade. Source hashes refer to the
whole original stylesheet. Re-export to refresh the blocks when it changes.
