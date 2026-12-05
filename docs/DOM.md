# DOM contract

## 6. DOM contract

CSS and tests depend on these names. They are part of the public API. In
this version they change only by the renames in the table below, so that
the DOM uses the words of §0. New `data-*` attributes may be added (for
example `data-edge`, `data-lane` and `data-frame` on the SVG groups, which
have no ids in today's DOM). No other name may change or disappear. The list
below is the minimum. Task stage 0 extracts the full list from
`src/styles/map.css`, `tests/book.spec.ts` and `src/components/callouts.ts`
and adds it here.

| Old name                       | New name                    | Used today in                                          |
| ------------------------------ | --------------------------- | ------------------------------------------------------ |
| `data-track`                   | `data-scenario`             | player, 21 places in `book.spec.ts`                    |
| `data-concept-track`           | `data-concept-scenario`     | player, `Concepts.astro`, 1 test                       |
| `data-role="tracks"`           | `data-role="scenarios"`     | `MapFigure.astro`, player                              |
| `data-role="nexttrack"`        | `data-role="nextscenario"`  | player                                                 |
| `data-view="step" \| "all"`    | `data-mode="step" \| "all"` | `MapFigure.astro`, player, 23 places in `book.spec.ts` |
| class `tracks` (`.seg.tracks`) | class `scenarios`           | `MapFigure.astro`, one selector in `map.css`, 1 test   |

Only the class is in CSS (one selector in `map.css`). The golden snapshots (stage 0) are taken with
the old names; the parity test does not depend on attribute names.

- Figure: `[data-figure="map"]`, `[data-map-data]`, `.map svg`,
  `[data-role="panel" | "more" | "scenarios" | "back" | "next" | "replay" |
"flowlog" | "nextscenario"]`, `[data-mode="step" | "all"]` with
  `aria-pressed`.
- Scenario chips: `[data-scenario="<scenario id>"]` with `aria-pressed`.
- Stepper: `[data-seg="<index>"]`, `aria-current="step"`, classes `done`,
  `now`; `.count` text `"<label> · Step i of n"` (`"Step i of n"` when
  `counterLabel` is false).
- Whole map: `[data-go="<index>"]`, `[data-li="<index>"].now`,
  `.line.old | .new | .err` in the flow log.
- SVG: `.lane`, `.frame`, `.node[data-node]`, `.edge`, `.etext`, `.badge`,
  `.badge.cur`, `.token`, `.token-glow`, state classes `ghost`, `cur`,
  `trail`, `visit`, `failnow`, `oknow`, `hl`, `.callout[data-callout]`.
- Panel: `.head h2`, `.log`, `.fix`, `.code .ttl`, `.code pre`, `.defs`,
  `.refs .src a`, `.hint`.
- Concepts: `[data-map-concepts] li[data-nodes]`, `[data-step]`,
  `[data-concept-scenario]`.

### 6.1 Extracted contract (stage 0)

Extracted from map.css, the map selectors in book.spec.ts, callouts.ts and
the existing component/player markup. The rename table above applies at
stage 5; shared prose-callout names remain owned by the book.

- Classes: `all`, `bad`, `badge`, `bar`, `below`, `callout`, `cgroup`, `cm`, `code`, `concepts`, `count`, `cur`, `custom`, `dash`, `deeper`, `def`, `defs`, `done`, `dot`, `edge`, `err`, `etext`, `fail`, `failnow`, `fix`, `flowbar`, `foot`, `frame`, `fwd`, `ghost`, `gloss`, `good`, `head`, `hint`, `hl`, `lane`, `line`, `log`, `map`, `map-concepts`, `map-deeper`, `map-figure`, `map-ui`, `meta`, `mono`, `more`, `n`, `nav`, `new`, `next`, `node`, `now`, `oknow`, `old`, `panel`, `prose`, `pwc`, `pwc-callout-token`, `pwc-fig`, `pwc-n`, `pwc-prose`, `refs`, `sbtn`, `seg`, `segs`, `src`, `stepper`, `tag`, `term`, `token`, `token-glow`, `tracks`, `trail`, `ttl`, `visit`.
- Attributes: `data-callout`, `data-callout-active`, `data-callout-paragraph-active`, `data-concept-track`, `data-figure`, `data-figure-callout`, `data-go`, `data-li`, `data-map-concepts`, `data-map-data`, `data-nodes`, `data-prose-callout`, `data-role`, `data-seg`, `data-step`, `data-view`.
- HTML/ARIA: figure id and tabindex=0, named Scenario and View button
  groups, aria-pressed on scenario/mode controls, aria-current=step,
  disabled boundary buttons, aria-live=polite panel, accessible SVG title,
  callout aria-controls/labels, linked figure/prose marker ids.
- Events: pwc-reveal-callout from prose to figure; mouseenter/leave and
  focusin/out on concepts; ArrowLeft/ArrowRight except in input/textarea/
  select; pagehide stops playback, pageshow(persisted) resets.
- SVG order: defs, lane/frame group, edges, nodes, edge text, badges,
  token/glow, callouts. Lanes/frames/edges retain authored key order.
- SVG attributes: viewBox, marker-end with per-figure marker id,
  visibility, cx/cy, textLength/lengthAdjust, and the measured label y
  positions/tspan x/y; label fitting must preserve them.
- Panel details move to .more in document order: in step mode, log, fix,
  code, defs, refs; in all mode, all-step list, flow log. The selector list
  in the old split() does not reorder them. Keyboard focus survives panel
  replacement.

## Stage A executable contract

The historical extraction above includes book-owned prose callouts and obsolete
attribute names for provenance. The current player uses `scenario` and `mode`.
The live announcement is a separate `role="status"` element, not a live panel.
The following machine-readable table is exercised against every demo map by
`test/browser/contracts.spec.ts`; detailed dynamic contracts remain covered by
`player-layers.spec.ts` and `player.spec.ts`. Prose callout interactions stay in
the book's integration suite.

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

## Node visit numbers

When node badges are enabled, each step without edges attaches its number to
its first current node. Repeated visits accumulate separate badges in step
order along the top edge, starting at the top-right corner and moving left.
Each badge has radius 8; adjacent centres are 20 SVG units apart. Badges keep
their size and remain visible even when the row runs beyond the node's other
corner. Step mode reveals the row progressively; whole-map mode shows all
visits. Motion preferences do not change these positions.

When mounted, each step badge exposes its zero-based step index as `data-go`, with
`role="button"` and `tabindex="0"`. Clicking the circle or number, or pressing
Enter or Space while focused, selects that step in step mode, including when
starting from whole-map mode. Edge and repeated-edge badges use the same
interaction as node visit badges.
