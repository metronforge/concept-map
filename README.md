# @metronforge/concept-map

Step-by-step maps of processes, with a check that the story can really happen.

Readers step through a process, switch scenarios and watch a dot follow the
flow. You never write coordinates; the layout is automatic.

![The coffee shop map in Whole map mode: a dot travels from the guest to the cashier, the barista and back](https://raw.githubusercontent.com/metronforge/concept-map/main/docs/media/coffee-whole-map.gif)

**Try it:** [an AI agent with a policy check](https://metronforge.github.io/concept-map/examples/agent/) ·
[coffee shop](https://metronforge.github.io/concept-map/examples/coffee/) ·
[door, a state machine](https://metronforge.github.io/concept-map/examples/door/) ·
[Euclid's algorithm](https://metronforge.github.io/concept-map/examples/gcd/) ·
[agent map with an audio clock](https://metronforge.github.io/concept-map/examples/clock/)

## A story that cannot happen

A customer pays while the store packs and ships. Save this as `order.cmp`:

```text
entity Order {
  paid: boolean = false
  packed: boolean = false
  shipped: boolean = false
}

rule paidBeforeShipping = not order.shipped or order.paid

op pay(o: Order) { effect o.paid := true }
op pack(o: Order) { effect o.packed := true }
op ship(o: Order) { requires o.packed effect o.shipped := true }

order: Order "Order"

scenario "Buy a book" {
  view states order
  parallel {
    lane customer { step "Pay": pay(order) }
    lane store {
      step "Pack": pack(order)
      step "Ship": ship(order)
    }
  }
  end "Shipped" { order.shipped }
}
```

Told in this order, the story is fine. But the two lanes run side by side, so
the check also tries the other orders:

```sh
npm install @metronforge/concept-map zod @dagrejs/dagre
npx concept-map check --all-orders order.cmp
```

<!-- prettier-ignore -->
```text
FAIL  order.cmp:21:7: scenario "Buy a book", step "Ship": rule broken: paidBeforeShipping (order.shipped is true; order.paid is false), declared at order.cmp:7:1
      order: "Pack" -> "Ship"
      "Ship" needs after "Pay"
```

Write `step "Ship": ship(order) after "Pay"` and the check passes. Then
`npx concept-map preview order.cmp` writes a page with the map.

## Three ways to get a map

- **Describe a process** in the text language above. Its scenarios are executed,
  so a step whose conditions do not hold is an error.
  [Guide](docs/AUTHORING.md) · [Reference](docs/dsl/REFERENCE.md)
- **Record a run** of your own code with `/trace`, so the map shows what
  happened. [Example](examples/gcd/)
- **Write JSON** yourself, as in the quick start below. Here
  `npx concept-map check map.json` checks names and the drawing, not the logic
  of the story.

The text language is preparing for stability. Until it is declared stable, it
can change in a minor version. A check speaks about the scenarios you
describe, not about your real system.

To turn a Playwright run into an editable process, see the [experimental drafting guide](docs/PLAYWRIGHT.md).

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
      href="https://esm.sh/@metronforge/concept-map@1.15.0/css"
    />
    <script
      type="module"
      src="https://esm.sh/@metronforge/concept-map@1.15.0/element"
    ></script>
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
