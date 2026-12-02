# Status text and special node paints

Reproduce from the repository root:

```sh
npm run build
node scripts/colour-special-catalogue.mjs
node scripts/colour-special-catalogue.mjs --check
```

Check mode compares fresh measurements with recorded files without writing.
It first checks the opaque inventory. Local inputs combine literal library
properties with local example HTML overrides; comparison contexts use defaults.
The frozen `../book-input/special-paint.json` contains the book's resolved
success/failure colours and guarded paint blocks. Check the read-only export:

```sh
node scripts/export-book-colours.mjs /path/to/metronforge-site-dev/illustrated-playwright --check
```

- `defaults/`, `examples/`, `book/`: 82 reports, ten rows each (820 total).
- `summary.md`: report index with code text and special node contrast findings.

The two code rows measure success and failure text against the code block's
map background at 4.5:1. The eight node rows measure two fill recipes: accent
for highlight, oknow and active callout; failure colour for failnow. Each
mixes 12% stroke with 88% node fill in encoded sRGB. Text and tag are checked
against that fill at 4.5:1; the stroke is checked against the fill and the map
background at 3:1. Identical accent recipes are grouped into one style case.
Guards reject changed recipes or changed base text/role declarations. Source
hashes tie each report to the opaque inputs, stylesheet and host/export.

All 820 contrast checks pass: 360/360 local, 230/230 book light and 230/230
book dark. These are potential style cases repeated across maps, not counts
of painted objects or independent colour sets. Status success and failure
share the same library fallback colour; passing contrast says nothing about
whether those meanings can be distinguished by colour alone. These reports
apply no categorical pair threshold to status roles.

APCA SA98G signed Lc is informational only. RGB and WCAG ratios are displayed
to nine decimals, APCA to six; checks use unrounded values. No CSS, checker
threshold, generated palette or drawing changes here.

These are isolated non-ghost nodes, without overlapping lanes or combined
state classes. The book's persistent `.node.fail` text override, ghost special
states, tokens/glows, trail/visit strokes and other surface mixes are outside
this increment. No current/normal ordering is claimed here. This source
inventory does not execute the browser cascade or inspect the deployed site.
