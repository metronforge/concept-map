# Counted opaque colour patterns

Reproduce from the repository root:

```sh
npm run build
node scripts/colour-patterns.mjs
node scripts/colour-patterns.mjs --check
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

This is an opaque-only pattern report, not completion of the painted-state
catalogue. Persistent failure overrides, combined states, tokens and other
surfaces remain. No cross-catalogue conclusion, generator adjustment, CSS
change or APCA acceptance band follows from this increment.
