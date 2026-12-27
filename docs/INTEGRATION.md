# Use a map without a framework

`mount`, `renderFigure` and `renderSvg` trust their typed map. JSON and host
layouts are checked; call `validateReferences` on other untrusted input.

## Render on the server, then connect the player

```js
import { ResolvedMapSchema, renderFigure } from "@metronforge/concept-map";
const map = ResolvedMapSchema.parse(data);
const html = renderFigure(map, { id: "coffee" });
```

Give each figure a unique `id` for its SVG marker. `strings` accepts the same panel translations as `MapPlayer`.

Place the figure in a [size query container](CSS.md#responsive-player) for a
single column on narrow screens. Connect the player in the browser.

```js
import { mount } from "@metronforge/concept-map/dom";
import "@metronforge/concept-map/css";
const host = document.querySelector("#map-host");
const map = JSON.parse(host.querySelector("[data-map-data]").textContent);
const player = mount(host, map);
// When the host is removed:
player.destroy();
```

`mount` reuses matching markup and stops any previous player on the host or figure.
It returns a `MapPlayer` with `dispatch`, `replay` and `destroy`.

For hand drawings, pass `{ fit: true }` to `renderFigure`, `mount` or `MapPlayer`,
or use `<concept-map fit>`. CSS fits the drawing to its column. The player then
applies `--cmap-min-text` to text alone. For automatic layout use `narrowLayout`.
With both, a clean narrow drawing wins and `fit` scales the fallback.

`renderSvg`, `renderFigure` and `mount` draw line jumps by default. Pass
`{ lineJumps: false }` to turn them off. `mount` keeps a matching server
figure's setting unless you override it. At crossings inside straight stretches
(`H`, `V` or axis-aligned `L`), the horizontal arrow arcs up if possible, otherwise
the vertical one arcs right. Arcs need 4 units (their radius) to each end, 12 to
either arrowhead and 8 between centres on a stretch. Dashed arrows never jump.
Jumps skip node and frame boxes and crossings within 12 units of a label,
badge or repeat badge. Tokens follow the original route.

For automatic layout, import `layoutNarrow` beside `layout`. The callback for
`mount` or `MapPlayer` may return `undefined` if resizing does not converge.

```js
const wide = await layout(source, dagreEngine);
const player = mount(host, wide, {
  narrowLayout: (widthEm, signal) =>
    layoutNarrow(source, dagreEngine, widthEm, { signal }),
});
```

The player requests a narrow layout if the wide drawing has hard defects or
exceeds the available width by more than one pixel. It prefers a clean narrow
drawing, then a converged panel drawing. While waiting or if neither works,
the wide drawing stays visible. Overflow alone never hides its arrow labels.

A drawing that is still larger than its frame is shown like this:

- "Whole map" makes all of it visible, however small its text becomes.
- "Step by step" shows it whole if 80% of its natural size is enough. Otherwise
  the player scrolls to the current step. All steps of a scenario share one scale,
  between 60% and 100%. Readers can scroll by hand until the next step.

Set `--cmap-map-height` to limit the height of the frame. Tall maps then follow
the steps too. Maps with `fit` and maps whose width the host sets in CSS keep
their size. The page itself never scrolls because of a step.
One page em spans 10.5 drawing units. Node labels keep 12.5 units and tags 9.5.
Returning to wide requires a clean fit and one em of growth since the switch.
Switches preserve the scenario, step, URL, focus and active token animation.
The callback must preserve the map's identifiers and content; only geometry may
change. Do not supply it for hand-drawn maps, whose geometry must stay fixed.

The callback receives the width in em and an `AbortSignal`. The player reuses
work at the same width. A new width, a return to wide or `destroy()` aborts
pending work. Late results are ignored. Active failures bubble as `maperror`
with the error in `detail`. Only a different width triggers a retry.

`layout` and `layoutNarrow` accept `{ signal }` and reject with `AbortError`
between attempts. Narrow layout yields between draws. More than 1,000 placement
solves or channel routings in one call throw `LayoutBudgetError`: undecided.
Optional route searches count separately and give up without an error.

If the active animation fails, the player stops it, clears its tokens and trail,
and emits one bubbling `maperror`. The detail is an `Error` that names the
failing hop (counted from 1) and keeps the original error as its `cause`.
Replaying or resetting still works. Failures from cancelled, superseded or
destroyed playbacks emit no event.

## Drive a map from your clock (experimental)

A timeline turns a time in milliseconds into a picture of one scenario.
The host supplies the time, so seeking backward gives the same picture as
seeking forward.

```js
import { timeline } from "@metronforge/concept-map/timeline";
const line = timeline(map);
// Read seconds from the media element and give the map milliseconds.
player.follow(line, () => audio.currentTime * 1000);
```

By default, the first scenario plays step by step. Use `scenario` to choose
another scenario by ID, or `view: "all"` for whole-map playback. Supply
`starts` from step IDs to increasing start times and optionally an `end`.
Without `starts`, `end` must be at or after the natural end.
The times belong to the timeline and stay outside the map. A hop keeps its
usual speed when it fits, and speeds up with the other hops in its step
when the interval is shorter.

For a slider in milliseconds, call `player.show(line, Number(slider.value))`
on input. This stops the previous clock and draws immediately. Selecting a
step stops following before `mapchange` fires, even on the current step.
The host can seek to `line.steps[event.detail.step].start` and follow again. The
subscription has `active` and `stop()`. With reduced motion, the player keeps
the timing, steps and marks and hides the moving dot.

For offline frames, call `renderSvg(map, { moment: line.at(frame * 1000 / fps) })`.
The [clock example](../examples/clock/) includes the audio and slider page
and a script that exports SVG frames for an external video tool.

## Use the custom element

```js
import "@metronforge/concept-map/element";
import "@metronforge/concept-map/css";
```

```html
<concept-map src="coffee.json"></concept-map>
```

- `src` supplies the map URL.
- `layout` selects a built-in engine for source maps.
- `line-jumps="off"` disables jumps. Omitting it or using any other value enables them.

The element reads `element.map` first, even if set before registration, then
`src`, a direct child `<script type="application/json">`, or JSON in a server
figure. Set `map = undefined` to return to URL or inline data.

Match `fit` and `line-jumps` to reuse a server figure in `<concept-map>`.
The player fits labels, updates panels and assigns a unique SVG marker.

`await element.ready` waits for the latest input and returns the player (or
`undefined` when no input exists yet or the request was superseded).
`element.player` exposes the current player. `mapready` bubbles with that player
in `event.detail`; `maperror` bubbles with the loading or validation error.
`ready` rejects on errors, even if nobody subscribes to the event. A failed input
leaves existing markup visible but stops its player. There is no silent fallback
to a lower-priority input. HTTP failures include the status code.

Changes to `src` or `map` abort the fetch and built-in layout. The element ignores
late host layout results. Removal destroys the player and aborts loading. Reinserting
it starts at the first step and reconnects once. Inline JSON can arrive after
connection; updating a direct child script reloads it. Once mounted, its data
is retained in the figure's embedded JSON; use `map` or `src` for later changes.

## Supply layout for a source map

Resolved maps play immediately. This example lays out a source map with Dagre.

```html
<concept-map src="coffee.json" layout="dagre"></concept-map>
```

`layout="elk"` selects ELK instead. Importing the element alone loads neither
engine. The layout entry and selected adapter load through dynamic imports only
when a source map needs them. Bundlers must preserve code splitting to retain
this download behavior. Changing the attribute retries the original source,
including inline JSON that has already been replaced by rendered markup.

Both engines provide their own narrow layout. Resolved maps keep their geometry.
A host's `element.layout` takes priority over the attribute. Pair it with
`element.narrowLayout` to offer a narrow drawing too:

```js
import "@metronforge/concept-map/element";
import { layout, layoutNarrow } from "@metronforge/concept-map/layout";
import { dagreEngine } from "@metronforge/concept-map/layout/dagre";

const element = document.querySelector("concept-map");
element.layout = (source) => layout(source, dagreEngine);
element.narrowLayout = (source, widthEm, signal) =>
  layoutNarrow(source, dagreEngine, widthEm, { signal });
element.map = sourceMap;
```

Each callback gets a fresh source copy. Return `undefined` for no narrow drawing.
Changing either callback reloads the map. Set both together for one load.
A source map needs an engine or `layout`. Host layouts may change only [geometry](FORMAT.md#geometry).
The element reads at most 2 MB of JSON. Invalid results raise `maperror` on
the element or player before display. The error lists the affected paths.
Failed or superseded loads never mount an obsolete result.

To use [esm.sh](https://github.com/esm-dev/esm.sh#supported-registries),
load `https://esm.sh/@metronforge/concept-map@VERSION/element` as a module
with a pinned version. Before publication use
`https://esm.sh/gh/metronforge/concept-map@COMMIT/src/element.ts` with a
full commit ID. Load CSS separately and ensure the CDN serves the engine peer.

## Check scenario steps

From 0.8, `layout` and `validateReferences` from `./layout` reject invalid
transitions. Errors name the scenario, step, rule and edge or nodes involved.

1. Context: nodes shown or current so far, and frames revealed with them.
2. Both ends of a named edge must be current or in context.
3. After step 0, a current node with arrows was just current or borders context.

## Entry points

| Entry                                               | Contents                                     |
| --------------------------------------------------- | -------------------------------------------- |
| `@metronforge/concept-map`                          | schemas, model and server renderers          |
| `@metronforge/concept-map/dom`                      | `mount`, `MapPlayer`, and `connectConcepts`  |
| `@metronforge/concept-map/element`                  | registers `<concept-map>`                    |
| `@metronforge/concept-map/layout`                   | `layout`, `check`, `checkNodeText`, `refine` |
| `@metronforge/concept-map/layout/dagre`             | `dagreEngine`                                |
| `@metronforge/concept-map/layout/elk`               | `elkEngine`                                  |
| `@metronforge/concept-map/layout/browser`           | text measurement with the page's fonts       |
| `@metronforge/concept-map/trace`                    | record a scenario from a run                 |
| `@metronforge/concept-map/color`                    | palette generator and colour checks          |
| `@metronforge/concept-map/css`                      | the player stylesheet                        |
| `@metronforge/concept-map/source-map.schema.json`   | JSON Schema of the source map                |
| `@metronforge/concept-map/resolved-map.schema.json` | JSON Schema of the resolved map              |

## Migration to 0.11.0

Remove unknown fields from format 3 maps, including nested objects. Use the reported path to fix typos.
Keep host metadata separately. An optional root `$schema` string is allowed. Send certificates without extra fields.

## Migration to 0.10.0

The map format is unchanged. Keep using `renderDeeper` and `data-map-fit`.
The schema factories `mapSchema` and `sourceMapSchema` are experimental.

| Old name                                                                                                            | What to do instead                                                                  |
| ------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `reduce`                                                                                                            | Call `MapPlayer.dispatch` and read `state`.                                         |
| `planFlow`, `reducedFlow`                                                                                           | Use player playback and the `reducedMotion` option.                                 |
| `renderPanel`                                                                                                       | Place both parts from `renderPanelParts`.                                           |
| `escapeHtml`, `renderInline`                                                                                        | Escape host templates yourself and pass map text to the renderers.                  |
| `Animator`, `Geometry`, `animator`, `geometry`                                                                      | Omit these options on `mount` and `MapPlayer`. The player measures and animates.    |
| `FlowHooks`, `Playback`                                                                                             | Listen for `mapchange` and use `replay` or `destroy`. There is no segment callback. |
| `MapPlayer.highlight`                                                                                               | Bind the concept list with `connectConcepts`.                                       |
| `observedAttributes`, `connectedCallback`, `disconnectedCallback`, `attributeChangedCallback`                       | Let the browser manage the element lifecycle.                                       |
| `measureLabel` export                                                                                               | Use `fontTableMeasurer.measure`. The option keeps its name.                         |
| `LabelMeasurer`, `LabelSize`, `LabelStyle`, `Measurer`, `NodeTextMeasurement`, `NodeTextVariant`, `TextMeasurement` | Import types from `@metronforge/concept-map/layout` instead of `/layout/browser`.   |
| Private DOM selectors and `--cmap-label-min`                                                                        | Use the public figure hooks and set `--cmap-min-text` with `fit`.                   |
