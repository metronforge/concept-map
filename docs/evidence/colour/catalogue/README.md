# Colour catalogue: local opaque roles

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

There are 36 colour reports and 426 measured role/pair rows. Light and dark
reports deliberately show the same colours: the library and these local hosts
have no dark overrides. These are today's colours, not the proposed generator's
dark defaults. The three standalone process examples override the layer with
`#39766b`; comparison pages use the library fallback instead.

Each report lists opaque input colours, WCAG role contrast, all four OKLab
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
painted state. Opacity-based ghosts, tinted current nodes, status/frame colours,
other surface mixes and APCA reporting remain to be catalogued. The checker
has no APCA metric yet. The book site's layer colours and live map counts
(`metronforge-site-dev`, `illustrated-playwright`) still need a read-only export.
Do not infer book colour defects from these fixture layer counts, or draw
cross-catalogue patterns before that inventory is complete. No generator choices
are made from this partial inventory.
