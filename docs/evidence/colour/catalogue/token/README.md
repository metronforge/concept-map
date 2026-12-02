# Token paints

Reproduce from the repository root:

```sh
npm run build
node scripts/colour-token-catalogue.mjs
node scripts/colour-token-catalogue.mjs --check
```

The last command compares measurements without writing. The script first checks
that the opaque catalogue is current. Book token rules are frozen in
`../book-input/token-paint.json`; status colours come from `special-paint.json`.
Both retain the source stylesheet hash from `provenance.json`. Compare the
export with the read-only site checkout using the command in
[../book/README.md](../book/README.md).

- `defaults/`, `examples/`, `book/`: one report per opaque context, 82 reports
  with six rows each (492 WCAG/APCA role/background cases).
- `summary.md`: report index and counts of token disk contrast defects.

A normal token disk uses the accent; a failure token uses the failure colour.
Both have an opaque background-coloured 2-unit outline. The disk must have
3:1 contrast with this separating outline. A glow painted behind it uses the
same colour at 25% opacity. Its composited RGB channels use encoded sRGB,
without hex rounding. The outline/glow boundary and glow/map contrast are
reported for information only: the glow is decorative and the outline
separates the meaningful disk. They receive no pass/fail classification.
A glow is not an inactive ghost; the ghost floors and order do not apply.
APCA is informational for every row. Classification uses unrounded WCAG values.

This measures an isolated token over the map background. It does not measure
animation frames, antialiased edges, overlap with paths, nodes, labels or
callouts, the distinction between normal and failure tokens under simulated
vision, or every possible surface along a route. The renderer places the glow
before the disk; its opaque outline covers the glow under the disk boundary.
No browser cascade is executed. The paint guard checks the CSS declarations
used by these calculations, including opacity and outline width. A changed
formula stops generation for review.

All 164 disk/outline checks pass (72 local and 92 book theme cases). These
are repeated style cases, not counts of visible tokens or independent colour
samples. Other combined states and surface mixes remain outside this increment.
