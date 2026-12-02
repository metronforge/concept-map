# Counted colour patterns

Reproduce from the repository root:

```sh
npm run build
node scripts/colour-patterns.mjs
node scripts/colour-patterns.mjs --check
node scripts/colour-painted-patterns.mjs
node scripts/colour-painted-patterns.mjs --check
```

Check mode writes nothing and first checks the source opaque catalogue for
staleness. These three generated reports add 60 finding counts, 72 unique
colour-pair rows and 24 layer-distribution rows:

- `opaque.md`: affected cases out of all eligible cases, separated by local
  or book context and light or dark theme. Distinguishes hard and advisory
  pairs, normal-vision passes that fail simulations, and pairs that fail
  under exactly one simulation. Lane text and opaque contrast are separate.
- `pairs.md`: unique colour pairs, hues, normal and worst distances, the
  limiting model and occurrence counts. Repeated layer IDs with the same
  colours share a row; their role-pair occurrences remain counted.
- `layers.md`: declared and used layer distributions, counting each example
  and book source once. Includes decisions taken for this increment.

The strongest observations in these opaque inputs are:

- At most four layers are used in 10 out of 10 examples and 18 out of 23
  book maps. More than six layers affects 0 out of 33 source maps.
- Lane text contrast fails in 0 out of 67 book lane cases per theme and
  0 out of 3 local lane cases per theme. Opaque role contrast also passes
  throughout. This does not describe ghost or tinted text.
- Layer–accent confusion affects 18 out of 82 book light pairs and 8 out
  of 82 book dark pairs. All these hard pairs pass normal vision. The light
  failures occur under deuteranopia alone; the dark failures occur under
  tritanopia alone. Local confusion affects 21 out of 21 pairs per theme,
  all under tritanopia alone.
- Among unique book layer–accent colour pairs, 2 out of 8 fail in light
  (layer hues 28.6° and 86.3°, accent 48.1°), and 1 out of 8 fails in dark
  (layer 26.8°, accent 54.5°). The two local layer–accent colour pairs both
  fail, including the 180.3° process layer against the 260.8° accent.
  A wide hue gap alone therefore does not guarantee separation.
- Layer–layer confusion affects 41 out of 123 book light pairs and 21 out
  of 123 book dark pairs. Of those, 39 and 19 respectively pass normal
  vision; the remaining two cases per theme are identical app/test colours.

Denominators are style/role cases, not counts of visible objects or independent
samples. Local reports include defaults and comparison variants; their light
and dark colours are identical. Unique-pair rows include only pairs that
co-occur in a map, not every possible combination in the book palette.

The painted-pattern command separately checks the ghost, current, frame, special,
failure and token inventories before writing six reports with 224 role/check counts.
Its `--check` mode writes nothing. Each row pools layer or lane IDs within a
mark and context family/theme, retaining inside/outside stroke distinctions.
The displayed ratio range describes the painted state, even on order rows.
Source classifications use unrounded measurements. Non-applicable order
checks and repeated ghost comparisons in current reports are excluded.

- `ghost.md`: floors and ghost < normal for basic marks. Tag floors fail in
  82 out of 82 contexts; dark book node strokes fail in 164 out of 164
  inside/outside cases. All 798 ghost order comparisons pass.
- `current.md`: current contrast and normal ≤ current, separated by mark.
  All 822 contrast cases pass; node text, tag and badge text lose contrast
  in 82 out of 82 contexts each. Book inside strokes lose contrast in 82
  out of 82 cases per theme; outside strokes lose contrast in 40 out of 82
  light and 63 out of 82 dark cases. Local node strokes pass all 84 order
  comparisons. The 46 book light edge/badge outline order cases all fail;
  their 46 dark counterparts all pass.
- `frame.md`: normal text passes in 82 out of 82 contexts, while normal
  borders, ghost text and ghost borders each fail in 82 out of 82 contexts.
  All 164 ghost order comparisons pass.
- `special.md`: all 820 isolated status-text and special-node contrast
  cases pass. Accent-filled states share one style case, as in the source
  inventory; this does not establish status-colour distinguishability.
- `failure.md`: 48 counts for persistent failure nodes. Normal contrast passes
  in 328 out of 328 cases; ghost tags fail in 82 out of 82 contexts. Ghost
  inside and outside strokes each fail in 23 out of 23 book dark contexts,
  with no failures in the other 59 contexts. All 328 ghost order cases pass.
  These are available style contexts, including maps without failure nodes.
- `token.md`: eight disk/outline counts, separated by normal or failure token.
  Disk contrast passes in 164 out of 164 cases (72 local and 92 book).
  The 328 decorative glow/map and outline/glow rows have no acceptance
  threshold and are excluded, as is informational APCA. This describes
  isolated map-background cases, not tokens along animation routes.

These counts describe each inventory separately. They do not combine into
one defect total or complete the painted-state catalogue. Combined states,
token route overlaps and other surfaces remain. No cross-catalogue conclusion, generator adjustment, CSS
change or APCA acceptance band follows from this increment.
