# Current paint

Reproduce from the repository root:

```sh
npm run build
node scripts/export-book-colours.mjs ../metronforge-site-dev/illustrated-playwright --check
node scripts/colour-current-catalogue.mjs
node scripts/colour-current-catalogue.mjs --check
```

The exporter reads the book checkout without changing it. Omit its `--check`
to refresh the frozen source inputs. Inventory generation and its `--check`
work offline. The inventory first checks opaque reports for freshness. Local
paint comes from `css/concept-map.css`; book paint comes from the frozen
`book-input/current-paint.json` and `book-input/ghost-paint.json`, whose hashes
must match the book provenance. Shared guards validate the measured formulas
against the appropriate stylesheet. A changed formula stops for review.
Input report and stylesheet hashes identify the measured sources.

- `defaults/{light,dark}.md`: library fallback roles.
- `examples/<name>/{local,comparison}-{light,dark}.md`: the opaque inventory's
  local host contexts and declared layers.
- `book/<map>/{light,dark}.md`: the book's own roles for each source map.
- `summary.md`: mark counts, current contrast defects and order defects.

The 82 reports add 822 measured mark cases: 264 local and 558 book cases.
Each case has a current contrast check and a normal ≤ current check, for
1,644 new checks. Comparable ghost < normal ratios are repeated from the
basic ghost formulas, without adding to this count. A case is a role and
background combination, not a visible object or a visited scenario state.
Roles are measured even when a map does not use them. Repeated local light
and dark colours and repeated book roles are not independent colour samples.

The basic `.cur` node fill is 10% accent and 90% node in encoded sRGB.
Tables retain fractional channels, without hex rounding, before measuring
WCAG contrast. Node text and tags are checked against this fill at 4.5:1.
Node strokes are checked at 3:1 against the fill inside and map background
outside, once per declared layer for comparison with the normal stroke.
Current edges use accent against map background. Current badges use map
background as text on an accent fill, with the accent outline measured
against the surrounding map background. Their normal outline is muted text
colour and their normal text is foreground on map background. The current
outline shares its interior fill, so there is no separate interior boundary.
Badges have no ghost rule, shown as `n/a`.

All 822 current contrast checks pass. Normal ≤ current fails for 108 of 264
local cases, 237 of 279 book light cases and 214 of 279 book dark cases.
Node text, tags and badge text lose contrast in all 82 report contexts for
each role, while retaining at least 4.5:1. The current tint reduces node text
contrast without changing the text colour. Reversing badge text onto accent
also reduces contrast compared with foreground on map background.
Book light edge and badge outlines lose contrast in 23 of 23 contexts for
each role; neither loses contrast in any local or book dark context.
Book node strokes lose contrast in 122 of 164 light cases and 145 of 164 dark
cases, compared with 0 of 84 local cases. These are findings about today's
paint, not changes to the checker, its bands or the CSS. Stroke width, which
also changes for current marks, is outside this contrast measure.

This remains a partial source inventory, not a browser cascade measurement
or proof of all reachable class combinations. It covers basic `.cur` nodes,
edges and badges in isolation. Special failure/highlight/visited/trail states,
active callouts, lane and frame borders, other mixed surfaces and overlaps,
transitions and APCA remain outside this increment. It does not choose any
generator adjustment or draw cross-catalogue hue patterns. Vision model
columns are absent because these are luminance checks, not pair distances.
