# Coffee shop: a map you can play

![The coffee shop map in Whole map mode: a dot travels from the guest to the cashier, the barista and back](https://raw.githubusercontent.com/metronforge/concept-map/main/docs/media/coffee-whole-map.gif)

Follow guest → cashier → barista, then switch from **Normal** to **Out of milk**.
[Open the coffee shop](https://metronforge.github.io/concept-map/examples/coffee/)
or copy its [HTML and JSON](examples/coffee/).

Save this source map as `map.json`. There are no coordinates:

<!-- prettier-ignore -->
```json
{
  "format": 3, "id": "coffee", "title": "Coffee shop", "direction": "right",
  "layers": {"process": {"label": "Process"}},
  "nodes": {
    "guest": {"label": "Guest", "layer": "process"},
    "cashier": {"label": "Cashier", "layer": "process"},
    "barista": {"label": "Barista", "layer": "process"}
  },
  "edges": {
    "order": {"from": "guest", "to": "cashier", "label": "Order"},
    "ticket": {"from": "cashier", "to": "barista", "label": "Make coffee"},
    "ready": {"from": "barista", "to": "guest", "label": "Coffee ready"},
    "empty": {"from": "barista", "to": "cashier", "label": "Out of milk"},
    "offer": {"from": "cashier", "to": "guest", "label": "Offer americano"}
  },
  "scenarios": [
    {
      "id": "normal", "label": "Normal",
      "steps": [
        {"id": "order", "title": "Place an order", "text": "The guest orders a coffee.", "show": ["guest", "cashier"], "current": ["cashier"], "edges": ["order"]},
        {"id": "brew", "title": "Make coffee", "text": "The cashier sends the order to the barista.", "show": ["barista"], "current": ["barista"], "edges": ["ticket"]},
        {"id": "serve", "title": "Serve coffee", "text": "The guest receives the coffee.", "show": [], "current": ["guest"], "edges": ["ready"]}
      ],
      "flow": [{"node": "guest", "step": "order", "log": []}, {"node": "cashier", "step": "order", "log": ["Order received."], "edge": "order"}, {"node": "barista", "step": "brew", "log": ["Making coffee."], "edge": "ticket"}, {"node": "guest", "step": "serve", "log": ["Coffee served."], "edge": "ready"}]
    },
    {
      "id": "out-of-milk", "label": "Out of milk",
      "steps": [
        {"id": "order", "title": "Order a cappuccino", "text": "The barista receives an order for a cappuccino.", "show": ["guest", "cashier", "barista"], "current": ["barista"], "edges": ["order", "ticket"]},
        {"id": "empty", "title": "Check the milk", "text": "The barista tells the cashier there is no milk.", "show": [], "current": ["barista"], "edges": ["empty"]},
        {"id": "offer", "title": "Offer an alternative", "text": "The cashier offers an americano.", "show": [], "current": ["guest"], "edges": ["offer"]}
      ],
      "flow": [{"node": "guest", "step": "order", "log": []}, {"node": "cashier", "step": "order", "log": [], "edge": "order"}, {"node": "barista", "step": "order", "log": [], "edge": "ticket"}, {"node": "cashier", "step": "empty", "log": ["No milk left."], "edge": "empty"}, {"node": "guest", "step": "offer", "log": ["Offer an americano."], "edge": "offer"}]
    }
  ]
}
```

Load the stylesheet, one module script and one element on an HTML page:

<!-- x-release-please-start-version -->

```html
<link
  rel="stylesheet"
  href="https://esm.sh/@metronforge/concept-map@0.6.5/css"
/>
<script
  type="module"
  src="https://esm.sh/@metronforge/concept-map@0.6.5/element"
></script>
<concept-map src="./map.json" layout="dagre"></concept-map>
```

<!-- x-release-please-end -->

Serve the files over HTTP, for example with `python3 -m http.server 8000`.
The [complete page](examples/coffee/index.html) adds a title, navigation and host styling.
The element fetches the JSON, loads dagre when needed and provides scenarios,
steps, an animated whole-map flow, keyboard controls and reduced-motion support.
Ready maps with geometry do not download a layout engine.

## Three ways to use the package

1. **Plain HTML:** use `<concept-map>` as above. It also accepts inline JSON or
   a `map` property and can hydrate server-rendered figures. Select `layout="elk"`
   for ELK, or supply an `element.layout` function.
2. **Browser code:** `mount(element, resolvedMap)` from `@metronforge/concept-map/dom`
   renders an empty host or hydrates matching markup and returns a player.
   Call `player.destroy()` when removing the host.
3. **Server rendering:** `renderFigure(resolvedMap)` from `@metronforge/concept-map`
   returns complete figure markup. Mount it in the browser to add interaction.

The last two accept resolved maps. For source maps, call `layout(source, engine)`
from `@metronforge/concept-map/layout` first. See [integration](docs/INTEGRATION.md)
and [automatic layout](docs/LAYOUT.md).

Framework examples: [React](docs/frameworks/react.md),
[Vue](docs/frameworks/vue.md), and [Svelte](docs/frameworks/svelte.md).

## Choose and check colours

Generate light and dark palettes or check host colours with the independent
[`@metronforge/concept-map/color` entry](docs/COLOR.md). It emits CSS custom
properties without loading the player, layout engines or Zod.

All ten examples and 18 of 23 book maps use at most four layers. The measured
lane labels pass text contrast, but some layer pairs and layer–accent pairs
become hard to tell apart under simulated colour vision deficiencies. The
generator checks all four vision models. Its two- through six-layer palettes
beat the book's existing colours, including when the book accent stays fixed.
See the [comparison and measured distances](docs/evidence/colour/palette-comparison.md).
Applying a palette is an explicit host choice; lane labels and CSS defaults
are unchanged.

## Lay out on the server

Install the optional engine with `npm install @dagrejs/dagre`. Read the source
map, resolve its geometry, then render the complete figure:

```js
import { readFile } from "node:fs/promises";
import { layout } from "@metronforge/concept-map/layout";
import { dagreEngine } from "@metronforge/concept-map/layout/dagre";
import { renderFigure } from "@metronforge/concept-map";

const map = JSON.parse(await readFile("map.json", "utf8"));
const resolvedMap = await layout(map, dagreEngine);
const html = renderFigure(resolvedMap);
```

`dagreEngine` is an object, not a function: pass it directly to `layout`, without
calling it. Include `html` in the server response and load the package stylesheet.
Use `mount` in the browser to add interaction.

Both built-in engines support same-rank alignment and required box-centre
`pin` hints through a shared solver. Preferred pins guide sketch order and
distance; they do not promise exact centres. The four stated relation hints
(`relation`, `align`, `between`, `equalSpacing`) also use a shared placement
stage. Placement is a settling heuristic near the engine drawing, with no
guarantee of a globally nearest or most compact solution.

Pass `onUnsupportedHints` to receive preferred hints that were not applied:
`layout(map, dagreEngine, { onUnsupportedHints: console.warn })`.
Each item retains the hint and its source path. The exported `UnsupportedHint`
type includes `reason: "unsupported"` for capability or routing refusals,
`reason: "contradiction"` for a checked conflict, and `reason: "undecided"`
when placement found no answer. Conflict diagnostics can include ordered
source paths and arrow ids in `conflicts`. A conflict involving a preference
does not prove that the required source constraints are contradictory.

Required hints that cannot be applied throw. For stated relations,
`isStatedRelationsError(error)` identifies an error whose `data.status` is
`contradiction`, `branch`, `undecided` or `routing`. A contradiction certificate
proves infeasibility in the recorded exact 1/64-grid model, including measured
box sizes; it is not a claim about every possible drawing. A branch failure
means the source model has a checked grid placement but the engine's choices
did not yield one. Undecided proves nothing about feasibility; routing means
boxes were placed but arrows could not be routed. A feasible candidate does
not establish uniqueness. See [hint syntax and support](docs/FORMAT.md#layout-hints)
and [placement limits and errors](docs/LAYOUT.md#stated-relations).

### Check a drawing

`check(source, resolved)` judges any laid-out map, whether an engine, a hand
drawing or an edited file produced it. It reports separate facts, not a score:

```js
import { check, checkNodeText } from "@metronforge/concept-map/layout";

const report = check(map, resolvedMap);
report.hard; // clear contact defects, overlapping boxes, broken routes and broken required constraints
report.constraints; // per-hint and lane verdicts; free hints have holds: null
report.labels.lines; // arrow labels crossed by a line
report.overlaps; // pairs of boxes that overlap, with the shared area
report.routes; // arrows that are empty, in pieces, detached or inside their own box
report.steps.steps; // step numbers on top of each other
report.crossings.count;
report.reading.share; // first scenario's arrows that point down or right
const textFit = checkNodeText(map, resolvedMap); // optional node-label and tag check
```

Each contact is `tight` or `defect`; clear ones are not listed. Two boxes
overlap when they share more than 1/128 unit in both directions; touching
edges do not count, and each overlapping pair is one hard defect. Every arrow
must draw one continuous line from the boundary of its source box to the
boundary of its target box; there is no invisible-arrow exception. A route is
`empty` with no segment of positive length (a lone moveto, identical
endpoints), `disconnected` when a subpath starts away from the previous end,
`detached` when an end stops more than 0.4 em outside its box (room for the
arrow marker), and `penetrates` when it runs inside its own source or target
box by more than the contact tolerance; touching or travelling along a
boundary is fine, and a self-loop is judged once against its box. Each such
route is one hard defect. Empty routes still render. Contact
thresholds are fractions of the arrow-label text size rather than fixed pixel
distances. This is a check of the specified geometric contract, not a
comparison of all semantic content in the two maps. Its tolerant drawing
verdicts differ from exact grid synthesis: a drawing can pass even when no exact
grid solution was found. A zero hard-defect count does not prove visual
quality; crossings and reading direction are separate facts.

`layout(map, dagreEngine, { strict: true })` runs the same check and throws an
error carrying the report when there are hard defects. Successful layout
without `strict` does not promise a drawing free of hard defects. Text is
measured with built-in font tables; pass `measureLabel` to use your own.
`checkNodeText(source, resolved, measure?)` returns an advisory list and never
adds to `hard` or makes `strict` reject. `check()` does not measure node text. Each
finding identifies the node, scenario (`null` for base text), label or tag,
and overflow on each side in that text's em. Default measurements are marked
`estimated`: they describe server markup with default fonts before browser
fitting. They cannot establish readability with host fonts or at narrow widths.
Pass a measurement callback as its third argument for independently positioned
bounds marked `measured` when obtained with real browser fonts after `document.fonts.ready`.
`await createNodeTextMeasurer(player.root, player.map)` from
`@metronforge/concept-map/layout/browser` supplies that callback, waits for fonts,
and measures every requested variant with the player's current styles and fitting.
Use it immediately; recreate it after font, width, style or map changes.
For annotation refinement, `nodeTextBounds(source, measure)` from the layout
entry adapts the same variant measurer to the per-node input of
`refine(resolved, measurer, nodeText)`. It preserves every scenario variant and
measurement provenance.
Check again with the actual fonts in the browser before accepting a drawing.

## More examples

- [Door: a finite state machine](https://metronforge.github.io/concept-map/examples/door/) —
  states, guarded transition labels and a self-transition. [Authoring notes](examples/door/README.md).
- [Euclid's algorithm](https://metronforge.github.io/concept-map/examples/gcd/) —
  a recorded loop with repeat badges and values in the log. [Authoring notes](examples/gcd/README.md).
- [Layout comparison](https://metronforge.github.io/concept-map/) —
  manual geometry, dagre and ELK side by side.

Each example is a standalone HTML page plus a source JSON file. Its README records
what the author had to work around; these notes inform the next release.

## Install and style

```sh
npm install @metronforge/concept-map zod
```

ESM only, Node ≥ 22.14. `zod` 4 is a peer dependency. MIT.
Install `@dagrejs/dagre` or `elkjs` when a bundled application uses that engine.
When arrow labels still collide after browser refinement, the player shows
their text beside step numbers in the panel. Whole-map mode groups the labels
by step. It checks again after resizing and restores labels to drawings that
have room. Hand-drawn boxes and routes stay fixed. See
[labels in the panel](docs/LAYOUT.md#arrow-labels-in-the-panel).

Load `@metronforge/concept-map/css` separately; host colours and fonts use the
custom properties in [docs/CSS.md](docs/CSS.md).

## Format 3

Maps declare their own layers and use plain text with inline code, emphasis and
strong marks. HTML is escaped. `SourceMapSchema` validates maps without geometry;
`ResolvedMapSchema` validates geometry for playback. `layout()` checks semantic
references before running an engine. See the [format guide](docs/FORMAT.md).

## Breaking changes in 0.3.0

The exported schemas use Zod Mini. `parse()` and `safeParse()` still work;
compose schemas with `zod/mini` and use its functional helpers instead of
classic schema methods. Check validation errors through `issues` (or package
errors through `kind`), not `instanceof` a classic `ZodError`. Map data and
validation messages are unchanged. See the [format guide](docs/FORMAT.md).

## Stability

Before 1.0 any minor version may change the API. The data format has its own
number (`format: 3`); format 2 is no longer accepted. The planned
changes are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and
[docs/DEBT.md](docs/DEBT.md).

## Exports

| Entry                                               | Contents                                         |
| --------------------------------------------------- | ------------------------------------------------ |
| `@metronforge/concept-map`                          | schemas, model and server renderers              |
| `@metronforge/concept-map/dom`                      | `mount`, `MapPlayer`, concepts and browser ports |
| `@metronforge/concept-map/element`                  | registers `<concept-map>`                        |
| `@metronforge/concept-map/layout`                   | `layout`, `check` and `measureLabel`             |
| `@metronforge/concept-map/css`                      | the player stylesheet                            |
| `@metronforge/concept-map/source-map.schema.json`   | JSON Schema of the source map                    |
| `@metronforge/concept-map/resolved-map.schema.json` | JSON Schema of the resolved map                  |

## Links

[Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) ·
[Releasing](RELEASING.md) · [Roadmap](docs/ROADMAP.md)
