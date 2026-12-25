# Colour palettes and checks

Import the independent core entry in Node or a browser:

```ts
import {
  palette,
  checkColors,
  ColorError,
} from "@metronforge/concept-map/color";

const p = palette(["client", "server", "queue"], {
  fixed: { light: { server: "#753646" } },
  accentHue: 255,
});
const css = p.toCss({ light: ".map-ui", dark: "[data-theme=dark] .map-ui" });
const report = checkColors(p.light);
```

`p.light` and `p.dark` each contain neutral `base` roles (`bg`, `node`, `fg`,
`mutedFg`, `border`), one reserved `accent`, and a `layers` record. The search
is deterministic for the same ordered layer ids and options. Ids must be unique
and follow the map identifier grammar: a letter, then letters, digits, `_` or `-`.
Empty lists are allowed. Generated colours are lower-case six-digit sRGB hex.
Fixed colours retain their spelling and participate in the search. They are
not repaired; check the result when supplying host colours.

Pass `kinds: { store: "#777777" }` in a theme for `checkColors` or in the
options for `palette`. Each icon colour needs 3:1 contrast against the node.
The palette checks both themes, throws `ColorError` on failure and emits
`--cmap-kind-<id>` for each supplied colour on success.

`accentHue` is an OKLCH angle in degrees (default 255; whole turns wrap).
To preserve an exact host accent, pass `accent: { light: "#285bb5" }` and/or
`accent.dark`. Its measured hue determines the layer exclusion window in that
theme. The generator accepts `#rgb` and `#rrggbb`, as does the checker.

`toCss` returns two rules using the supplied selectors verbatim. It emits the
existing background, node, foreground, muted foreground, border, accent and
per-layer custom properties. Add the text to a host stylesheet. It does not
apply styles or change the library's defaults. Selectors are trusted stylesheet
source supplied by the host.

`checkColors(theme)` returns `defects` and `metrics`. It checks opaque colours:
text needs WCAG contrast 4.5:1, meaningful lines need 3:1, and layer–layer and
layer–accent distances use the minimum OKLab distance across normal vision
and Machado protanopia, deuteranopia and tritanopia simulations. Distances below
0.04 are hard defects; below 0.06 are advice. More than six layers adds advice.
Optional `ghost: { text, line }` roles need 2:1 and 1.3:1 respectively and must
keep ghost contrast below normal contrast, with normal no higher than current.

Invalid colour values throw `ColorError` with a `path`. With
`checkColors(theme, { strict: true })`, hard defects also throw `ColorError`,
with the full report on `error.report`. Advice alone never throws.

Layer colours are intended for lines and marks with area. Lane labels still
use layer colours in the current renderer and can require more contrast than
these palettes guarantee, so check them as text. Painted states, transparency and
status colours also need their own checks; this entry does not inspect CSS or SVG.
Today's fallback layer and accent have a known hard distance defect, recorded
in the [colour findings](evidence/colour/README.md). Generating a
palette does not silently replace those defaults.

See the [generated palette measurements](evidence/colour/palette.md) for
2–8-layer results, fixed-colour cases, targets and search decisions.
