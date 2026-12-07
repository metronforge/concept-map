# CSS contract

Import `@metronforge/concept-map/css` to style the player.

## Responsive player

The stylesheet makes `<concept-map>` a block with `container-type: inline-size`
and sets the figure's inline margins to zero. The player uses one column at
container widths of 860 px or less and two columns at larger widths. The
defaults have zero selector specificity, so ordinary host rules can override
the element's `display` and `container-type` or the figure's margins.

For `mount()` or a server-rendered figure outside `<concept-map>`, set
`container-type` on an ancestor of the figure with an available width:

```css
.map-host {
  container-type: inline-size;
}
```

Inline-size containers cannot get their width from their content. If a map
sits in a shrink-to-fit layout such as a float or inline block, give the
container a width, for example `inline-size: 30rem; max-inline-size: 100%`.
To size the element from its content, set `container-type: normal` on it
and put `container-type: inline-size` on an ancestor with an available width.

## Custom properties

Set these properties on the figure or a host rule. Defaults are neutral.

- `--cmap-accent` — host colour.
- `--cmap-accent-low` — host colour.
- `--cmap-frame` — frame outline colour.
- `--cmap-success` — successful code-line colour.
- `--cmap-fail` — failure state, token and error code/log colour (not a layer).
- `--cmap-layer` — fallback layer colour (`#4d5156`, a neutral grey that suits any host and stays distinct from the accent for every colour-vision deficiency).
- `--cmap-bg` — host colour.
- `--cmap-border` — host colour.
- `--cmap-fg` — host colour.
- `--cmap-font-mono` — font family.
- `--cmap-font-sans` — font family.
- `--cmap-muted` — host colour.
- `--cmap-muted-fg` — host colour.
- `--cmap-node` — host colour.
- `--cmap-text-accent` — host colour.

For each key in a map's `layers`, set `--cmap-layer-<id>` on the figure and
concept container. Nodes, lanes and concept dots use that property, falling back
to `--cmap-layer`. Layer ids use the schema's CSS-safe identifier grammar.
There is no built-in layer list or special case for a layer named `app`.

```css
.map-ui {
  --cmap-layer-service: #526a8a;
  --cmap-layer-guest: #8a526a;
}
```

## Generate or check a host palette

The independent `@metronforge/concept-map/color` entry generates neutral base
roles, layer colours and a reserved current-step accent for light and dark themes:

```ts
import { palette, checkColors } from "@metronforge/concept-map/color";

const p = palette(["service", "guest"]);
const css = p.toCss({ light: ".map-ui", dark: "[data-theme=dark] .map-ui" });
const report = checkColors(p.light);
```

Add `css` to the host stylesheet. The two rules set `--cmap-bg`, `--cmap-node`,
`--cmap-fg`, `--cmap-muted-fg`, `--cmap-border`, `--cmap-accent` and each
`--cmap-layer-<id>`. Other properties above keep their existing values. Selectors
are trusted stylesheet text. The function returns text and does not insert it.

The checker requires 4.5:1 for text roles and 3:1 for meaningful lines. It
measures layer–layer and layer–accent separation under normal vision and three
colour vision deficiency simulations: below 0.04 OKLab distance is a hard
defect, below 0.06 is advice. APCA Lc is informational. Host colours can be
checked directly; fixed generator colours remain as supplied and may fail.
See [the colour API](COLOR.md) for fixed colours, exact accents and strict errors.

The measured book lane labels pass text contrast; its colour pairs can still
be confused under simulation. Generated layers are intended for lines and
marks with area, so lane labels need a separate drawing change before they
can use these palettes without their own text contrast check. Today's fallback
layer and accent retain their recorded hard separation defect. Generating CSS
does not replace the defaults automatically.

## Internal properties

These properties are set by the library; hosts must not set them:

- `--cmap-local-color` — the selected layer colour on a node, lane or concept group.
- `--cmap-label-min` — the minimum label size calculated for the rendered SVG width.

## Existing host integration

The old named properties (for example `--cmap-<old-layer>`) and internal aliases
(for example `--client`), and concept references to `--pw-*`, are removed.
Hosts can map existing colours to `--cmap-layer-<id>` themselves.
Arrowheads use `--cmap-muted-fg`, matching arrow lines. Hosts that previously
styled arrowheads through `--muted-fg` must use `--cmap-muted-fg` instead.
The library no longer declares or reads `--muted-fg`.
DOM classes and functional layout are unchanged.
Book spacing remains the host's responsibility.

The old frame colour input becomes `--cmap-frame`, and the successful code-line
colour becomes `--cmap-success`. Their neutral defaults are unchanged.

The SVG's natural width scales its viewBox by the figure's computed font size
relative to the layout's 10.5-unit edge labels. Server rendering assumes 16px
page text; mounting updates the width after fonts are ready and on resize.
Small diagrams therefore keep labels near page-text size. Larger diagrams shrink
to fit their container. The diagram is centered with `max-width: 100%` and
`height: auto`. Width is an SVG presentation attribute, so ordinary host CSS
such as `.map-ui .map svg { width: 100%; }` can override it without `!important`
or inline style permissions.

Arrow labels moved to the panel use `.arrow-labels`, `.n` and `.label`.
Their text inherits the panel's font size, including inline code, and wraps
within the container. Number circles and separators use the existing border,
foreground and muted-foreground tokens. No new custom properties are required.
Panel prose and titles also wrap long unbroken text at narrow widths.
