# Frame paint catalogue

Reproduce from the repository root:

```sh
npm run build
node scripts/colour-frame-catalogue.mjs
node scripts/colour-frame-catalogue.mjs --check
```

The check mode compares fresh measurements with recorded files without writing.
The script first checks the opaque inventory. Local inputs are literal library
properties plus local example HTML overrides; comparison contexts use defaults.
The book's frame colours and guarded paint rules come from the frozen
`../book-input/frame-paint.json`. Refresh or check that export with:

```sh
node scripts/export-book-colours.mjs /path/to/metronforge-site-dev/illustrated-playwright --check
```

- `defaults/`, `examples/`, `book/`: one report per opaque context, four rows
  each: normal text, ghost text, normal stroke and ghost stroke.
- `summary.md`: report index and counts of normal contrast, ghost floor and
  ghost order findings.

There are 82 reports and 328 measured WCAG/APCA role/background cases. Frames
have no fill. The normal border mixes 40% frame colour with 60% map background.
The ghost group's 25% opacity composites the resulting border and text onto
that background, in encoded sRGB. Guards reject changes to these formulas.
Reports hash the opaque input and CSS (or frozen book paint export). The book
export resolves theme aliases using the source files listed in its provenance.

Normal text is checked at 4.5:1 and the frame boundary at 3:1, treating it as a
meaningful group boundary. Ghost text uses the 2:1 floor and ghost boundaries
use 1.3:1. Ghost < normal is checked for each mark; there is no current frame
style to compare. APCA SA98G signed Lc is informational only. RGB and ratios
are displayed to nine decimals, APCA to six; checks use unrounded values.

Normal text passes in 82/82 contexts. Normal borders fail 3:1 in 82/82;
ghost text and borders fail their floors in 82/82 each. All 164 ghost order
checks pass. These are repeated style contexts, not independent colour sets
or counts of visible frames: maps without frames still have potential frame
styles measured here. No CSS or checker threshold is changed.

This measures isolated frame marks on the map background, not overlaps with
lanes or nodes, browser cascade overrides, or the deployed site. Special node
states, status colours and other surface mixes remain outside this increment.
