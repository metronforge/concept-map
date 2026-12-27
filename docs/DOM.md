# DOM contract

## Public hooks

Hosts can compose a figure or style the following hooks. Read state from the
player. Do not edit generated controls or SVG geometry during playback.

- Figure: `.map-figure.map-ui`, `[data-figure="map"]`, `.map svg`,
  `.panel.head`, `.panel.more`, `.map-status[data-map-status]`.
  Add `data-map-fit` to a composed figure to match the player's `fit` setting.
- Controls: `.bar`, `.seg`, `.scenarios`, `data-scenario`, `data-mode` (step or all),
  `data-seg`, `data-go`. Public `data-role` values are panel, more, scenarios,
  back, next, replay and nextscenario.
- Accessibility: group, img and status roles, `aria-current="step"`, `aria-pressed`,
  `aria-expanded`, `aria-label`, `aria-hidden` and `aria-busy`. Only the status announces changes.
- Drawing: `.lane`, `.frame`, `.node`, `.outline` (explicit shapes), `.edge`, `.etext`, `.badge`, `.callout`, `.tag`,
  `.token`, `.token-glow`. Use `data-node`, `data-edge`, `data-lane`, `data-frame`
  and `data-callout` to find items. The host can set `data-callout-active`.
- Nodes with a kind carry `data-kind`. Their optional `.kind-icon` uses the kind label as its accessible name. Arrows with a kind carry the same attribute and use its label as their accessible name.
- Drawing states: `.ghost`, `.cur`, `.trail`, `.visit`, `.failnow`, `.oknow`, `.hl`,
  `.custom`, `.dash`, `.mono`, `.fail`.
- Panel: `.count`, `.now`, `.done`, `.log`, `.line`, `.old`, `.new`, `.err`, `.code`,
  `.defs`, `.refs`, `.fix`, `.hint`, `.stepper`, `.flowbar`, `.all`, `.arrow-labels`, `.label`, `.n`.
- Reading: `.concepts`, `.deeper`, `data-map-concepts`, `data-nodes`, `data-step`,
  `data-concept-scenario`.

`mapchange` reports state changes while the player follows an experimental
[external clock](INTEGRATION.md#drive-a-map-from-your-clock-experimental).

## Private hooks

Other classes and attributes, including `.state`, `.changed`, `data-variable`,
`data-li`, `data-role="flowlog"`, SVG layer groups and embedded hydration
data, are implementation details. Leave them to the library. The browser
tests check private wiring as well as public hooks.

<!-- contract-table
[
  {
    "selector": "[data-role=panel]"
  },
  {
    "selector": "[data-role=more]"
  },
  {
    "selector": "[data-role=scenarios]",
    "attribute": "role",
    "value": "group"
  },
  {
    "selector": "[data-mode=step]",
    "attribute": "aria-pressed",
    "value": "true"
  },
  {
    "selector": "[data-mode=all]",
    "attribute": "aria-pressed",
    "value": "false"
  },
  {
    "selector": "[data-seg='0']",
    "attribute": "aria-current",
    "value": "step"
  },
  {
    "selector": "[data-map-status]",
    "attribute": "role",
    "value": "status"
  },
  {
    "selector": ".map svg"
  },
  {
    "selector": ".map svg[aria-label]",
    "attribute": "role",
    "value": "img"
  },
  {
    "selector": "[data-map-data]",
    "attribute": "type",
    "value": "application/json"
  }
]
-->

## Complete figures and mounting

`renderFigure` supplies this structure, including its own concepts and embedded
JSON. Hosts no longer need to copy a template. `mount` and `<concept-map>` share
it; see [integration](INTEGRATION.md). The figure's `data-map-id` records the map
id. `[data-map-status]` uses `.map-status` for visually hidden announcements.
Per-player SVG marker ids are intentionally unique after hydration.

## Arrow labels in the panel

When arrow text cannot fit, `[data-map-edge-labels]` has `visibility="hidden"`
and `aria-hidden="true"`. Both attributes are removed when labels return to
the drawing. `.etext[data-edge]` elements retain their text and coordinates for
measurement, but are not an additional accessible copy.

`.arrow-labels` is a list beneath the step explanation, before the navigation
controls. Each row has `.n` for its step number and `.label` for inline text.
In whole-map mode the list is inside the corresponding `[data-li]`, after its
step-selection button. Steps without labelled arrows have no list. Resizing
updates these rows without replacing buttons, links, or the flow log.
