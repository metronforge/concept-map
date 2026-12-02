# Colour catalogue: opaque roles

The APCA and painted-pattern reports below are historical research. Their
producer scripts are preserved on `archive/colour-catalogue-140` at commit
`040827a`; run the commands for those reports from that archive checkout.
APCA is no longer part of the package because of its licence restrictions.
The remaining raw catalogue will also be removed before merge, keeping the
findings and palette summaries.

Reproduce from the repository root with:

```sh
npm run build
node scripts/colour-catalogue.mjs
node scripts/colour-catalogue.mjs --check
```

The last command compares fresh measurements with the recorded files without
writing them. The script uses the internal checker; it adds no public API.

- `defaults/{light,dark}.md`: library CSS roles, including the fallback layer.
  The fallback/accent pair includes all four vision distances and the approved
  hard tritanopia finding (0.036455690).
- `examples/<name>/{local,comparison}-{light,dark}.md`: one report for each
  map, host context and theme. `local` applies literal custom properties from
  that example's HTML to the library defaults. A map without an HTML page is
  checked with defaults, not presented as a standalone published page.
  Framework examples have only the local context. Comparison variants that
  differ only in layout share their source map's colour report.
- `summary.md`: report index, role/pair row counts and checker defect counts.
- `layer-counts.md`: declared and referenced layers in all ten local map files
  and the 23 checked-in book fixtures. Book counts are fixture counts, not a
  fresh site inventory. References include nodes, lanes and concept groups.
- `book/`: light and dark reports for each of the 23 book source maps, a
  report index and source layer counts. See [book/README.md](book/README.md)
  for the read-only export command and its limits.
- `ghost/`: local and book opacity-composited node, edge and lane ghost roles, with
  floor and ghost-versus-normal checks. See [ghost/README.md](ghost/README.md).
- `current/`: basic current node, edge and badge paints, including tinted
  node fills and normal-versus-current checks. See [current/README.md](current/README.md).
- `apca/`: signed informational APCA Lc for all 82 opaque contexts and their
  lane labels (1,208 role/background rows). See [apca/README.md](apca/README.md).
- `apca-painted/`: signed informational APCA Lc for the 82 basic ghost and
  82 basic current contexts (1,620 mark/background rows). See
  [apca-painted/README.md](apca-painted/README.md).
- `frame/`: normal and ghost frame text and border WCAG, ghost order and
  informational APCA (82 reports, 328 rows). See [frame/README.md](frame/README.md).
- `special/`: status code text and isolated 12% special-node fills, with
  WCAG and informational APCA (82 reports, 820 rows). See [special/README.md](special/README.md).
- `failure/`: persistent failure node text, tags and inside/outside strokes in
  normal and ghost states (82 reports, 656 WCAG/APCA rows, 328 order checks).
  See [failure/README.md](failure/README.md).
- `token/`: isolated normal/failure token disks, separating outlines and decorative
  glow (82 reports, 492 WCAG/APCA rows). See [token/README.md](token/README.md).
- `patterns/`: counted opaque findings, unique colour-pair hues, layer-use
  distributions and separate per-role findings for the recorded ghost, current,
  frame, special and persistent failure paints. These do not combine inventories or select generator
  adjustments. See [patterns/README.md](patterns/README.md).
- `book-input/`: frozen book colours, reduced map inventories and source
  hashes. The catalogue command reads these without needing the site checkout.

There are 82 opaque colour reports and 1,666 measured role/pair rows: 36 local reports
(426 rows) and 46 book reports (1,240 rows). Local light and dark
reports deliberately show the same colours: the library and these local hosts
have no dark overrides. The book has separate light and dark colours.
These are today's colours, not the proposed generator's
dark defaults. The three standalone process examples override the layer with
`#39766b`; comparison pages use the library fallback instead.

Each opaque report lists input colours, WCAG role contrast, all four OKLab
pair distances, the worst vision model and checker defects. The checker requires
4.5:1 for base text, 3:1 for accent/layer lines, and treats the decorative base
border as exempt. Pair distances below 0.04 are hard and below 0.06 advisory.
Lane labels still use layer colours; additional text contrast rows measure them
against the CSS lane fill (6% layer mixed with 94% background in encoded sRGB)
at 4.5:1. Those extra rows are separate from the checker's defect count.
Numbers are displayed to nine decimals; classification uses unrounded values.

This is a partial catalogue. It reads local literal custom properties rather
than executing the browser cascade or fetching the pinned CDN stylesheet.
It covers the checker's opaque roles and lane text, not every CSS colour or
painted state. The separate ghost inventory adds 82 reports with 798
measured mark cases (1,596 floor/order checks), including 46 book reports
with 600 marks. The current inventory adds 82 reports with 822 mark cases
and 1,644 current contrast/order checks. The frame inventory adds 82 reports with 328 WCAG/APCA rows. The special inventory adds 82 reports with 820 WCAG/APCA rows for status
code text and isolated special-node fills. Persistent failure overrides add 82 reports with 656 WCAG/APCA rows and
328 ghost order checks in the failure inventory. Isolated tokens and glow add 82 reports with 492 WCAG/APCA rows. Combined states and other surface mixes remain to be catalogued. The checker now
reports APCA as an informational metric; its separate catalogue covers opaque
roles and lane text; the painted APCA inventory adds the basic ghost and current
marks. APCA for the remaining special states and surfaces is still to do. The book inventory comes from a read-only source
checkout, not a deployed-site scan. Do not draw cross-catalogue patterns before
the painted-state inventory is complete. No generator choices are made from
this partial inventory.

## Final scope

The author stopped catalogue expansion after the opaque findings and counted
painted reports above. Combined states and other surface mixes remain outside
this task; they are limitations, not prerequisites for the colour API. See
[the generator comparison](../palette-comparison.md) for two- through six-layer
results under all four vision models, including exact book accents. The
[palette report](../palette.md) records the earlier grid decision and prototype
targets. No further catalogue roles or threshold changes were needed.
