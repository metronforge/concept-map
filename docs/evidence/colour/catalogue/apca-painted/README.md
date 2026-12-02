# Informational APCA for basic painted states

Reproduce from the repository root:

```sh
npm run build
node scripts/colour-painted-apca-catalogue.mjs
node scripts/colour-painted-apca-catalogue.mjs --check
```

The script first checks the ghost and current inventories without writing
those files. It reads their measured foreground/background channels instead
of duplicating CSS paint formulas. Each output records its input's SHA-256.
The input channels are encoded sRGB rounded to nine decimals, not hex colours;
APCA results use those recorded channels and are displayed to six decimals.
They are numerical reports, not claims of six-decimal perceptual accuracy.
Changing a source paint formula requires updating its own inventory first.

- `ghost/`: 82 reports and 798 mark/background cases, including composited
  node text, tags, edge strokes, node strokes and lane text where present.
- `current/`: 82 reports and 822 mark/background cases, including tinted
  node text/tags, accent strokes and badge text.
- `summary.md`: row count for every report (164 reports, 1,620 cases total).

APCA SA98G uses the same implementation as the opaque APCA inventory; see
[its README](../apca/README.md) for the reference algorithm and licence.
Positive Lc means dark foreground on light background; negative Lc means
light foreground on dark background. Zero includes the algorithm's low
contrast clipping. No APCA thresholds, classifications or defects are added.
Line measurements are included for completeness, not as line-visibility
requirements. WCAG floors and order findings remain in the input reports.

Counts describe repeated role/background contexts, not visible objects,
scenario visits or independent colours. Local light and dark repeat colours;
book themes differ. The scope matches the basic ghost/current inventories:
special failure, highlight, visited and trail overrides, active callouts,
frame/lane borders, overlaps, transitions and other mixed surfaces remain
unmeasured. This is a source inventory, not a browser cascade measurement.
It does not complete the painted-state catalogue or choose generator changes.
