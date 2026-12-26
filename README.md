# @metronforge/concept-map

Diagrams your readers can play: step through a process, switch scenarios and
watch a dot follow the flow. You write JSON without coordinates; the layout is
automatic.

![The coffee shop map in Whole map mode: a dot travels from the guest to the cashier, the barista and back](https://raw.githubusercontent.com/metronforge/concept-map/main/docs/media/coffee-whole-map.gif)

**Try it:** [an AI agent with a policy check](https://metronforge.github.io/concept-map/examples/agent/) ·
[coffee shop](https://metronforge.github.io/concept-map/examples/coffee/) ·
[door, a state machine](https://metronforge.github.io/concept-map/examples/door/) ·
[Euclid's algorithm](https://metronforge.github.io/concept-map/examples/gcd/)

## Quick start

No build step. Save this as `map.json`:

<!-- prettier-ignore -->
```json
{
  "format": 3, "id": "coffee", "title": "Coffee shop", "direction": "right",
  "layers": {"process": {"label": "Process"}},
  "nodes": {
    "guest": {"label": "Guest", "layer": "process"},
    "barista": {"label": "Barista", "layer": "process"}
  },
  "edges": {
    "order": {"from": "guest", "to": "barista", "label": "Order"},
    "ready": {"from": "barista", "to": "guest", "label": "Coffee ready"}
  },
  "scenarios": [{
    "id": "normal", "label": "Normal",
    "steps": [
      {"id": "order", "title": "Order", "text": "The guest orders a coffee.", "show": ["guest", "barista"], "current": ["barista"], "edges": ["order"]},
      {"id": "serve", "title": "Serve", "text": "The guest receives it.", "current": ["guest"], "edges": ["ready"]}
    ],
    "flow": [
      {"node": "guest", "step": "order"},
      {"node": "barista", "step": "order", "edge": "order"},
      {"node": "guest", "step": "serve", "edge": "ready"}
    ]
  }]
}
```

Save this as `index.html` beside `map.json` and serve both over HTTP,
for example with `python3 -m http.server`:

<!-- x-release-please-start-version -->

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Coffee shop</title>
    <link
      rel="stylesheet"
      href="https://esm.sh/@metronforge/concept-map@1.3.1/css"
    />
    <script
      type="module"
      src="https://esm.sh/@metronforge/concept-map@1.3.1/element"
    ></script>
    <!-- Remove this style when updating both CDN pins to a release
         with the built-in responsive defaults. -->
    <style>
      concept-map {
        display: block;
        container-type: inline-size;
      }
    </style>
  </head>
  <body>
    <concept-map src="./map.json" layout="dagre"></concept-map>
  </body>
</html>
```

<!-- x-release-please-end -->

The map in the picture has a third node, a second scenario and a log:
[HTML and JSON](examples/coffee/).

## Install

```sh
npm install @metronforge/concept-map zod @dagrejs/dagre
```

ESM only, Node ≥ 22.14, `zod` 4. The layout engine is optional: use
`@dagrejs/dagre`, `elkjs`, or neither for maps that already have coordinates.

- **HTML:** the `<concept-map>` element, as above.
- **Browser code:** `mount(host, resolvedMap)` from `/dom`.
- **Server:** `layout()` from `/layout`, then `renderFigure()` returns the markup.

[Integration guide](docs/INTEGRATION.md) ·
[React](docs/frameworks/react.md) · [Vue](docs/frameworks/vue.md) ·
[Svelte](docs/frameworks/svelte.md)

## Documentation

- [Map format](docs/FORMAT.md): every field, text marks and layout hints
- [Layout](docs/LAYOUT.md): engines, fonts, narrow screens and errors
- [Check a drawing](docs/LAYOUT.md#check-a-drawing): find overlaps, broken arrows and crossed labels
- [Colours](docs/COLOR.md): generate and check light and dark palettes
- [CSS properties](docs/CSS.md): match your site's colours and fonts
- [Layout comparison](https://metronforge.github.io/concept-map/): by hand, dagre and ELK

In 1.x, breaking the [documented stable API](docs/ARCHITECTURE.md#stability-policy-for-1x)
or [map format 3](docs/FORMAT.md#compatibility-in-1x) requires a new major version.
See the [changelog](CHANGELOG.md) for changes by release.

[Contributing](CONTRIBUTING.md) · [Roadmap](docs/ROADMAP.md) · MIT

## Write a map as text

The experimental DSL runs scenarios and turns their traces into maps. Install
`chevrotain@^13.4.0` alongside the package. Save this as `light.cmp` and run
`concept-map map light.cmp`. See the [DSL reference](docs/dsl/REFERENCE.md).

```text
entity Light { on: boolean = false }
op switchOn(l: Light) { effect l.on := true }
lamp: Light
scenario "Turn on the light" { view states lamp
  step "Switch on": switchOn(lamp) end "Lit" { lamp.on } }
```
