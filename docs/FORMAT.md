# Format 3

A **source map** describes meaning without geometry. A **resolved map** adds
geometry and is the player's input. Both carry `format: 3`. Format 2 is rejected.
ADRs [0006](https://github.com/metronforge/concept-map/blob/main/docs/adr/0006-no-book-vocabulary.md), [0011](https://github.com/metronforge/concept-map/blob/main/docs/adr/0011-source-map-and-layout.md)
and [0013](https://github.com/metronforge/concept-map/blob/main/docs/adr/0013-format-3-schema-details.md) define this boundary.

```js
import { SourceMapSchema, ResolvedMapSchema } from "@metronforge/concept-map";

const source = SourceMapSchema.parse(sourceData);
const resolved = ResolvedMapSchema.parse(drawingData);
```

Pass a resolved map to `MapPlayer`. Use `layout()` or supply the geometry yourself.

## Compatibility in 1.x

Every valid format 3 map stays valid and keeps its meaning. Minor releases may
add optional fields or values. Older packages reject maps using them and name
the field. Removing or changing a field requires a new format
number and a major release. Fixed objects reject unknown keys. Records allow
user IDs, and custom leaves keep the host schema's rules.

The optional root `$schema` string helps editors. It has no effect on validation,
certificates or drawings. `layout()` omits it. Editors can load the 1.x schemas at these URLs.

- https://unpkg.com/@metronforge/concept-map@1/source-map.schema.json
- https://unpkg.com/@metronforge/concept-map@1/resolved-map.schema.json

The exported schemas are Zod Mini schemas. `SourceMapSchema.parse(value)` and
`SourceMapSchema.safeParse(value)` remain available, as do the corresponding
resolved-map methods. Compose them with Mini:

```js
import * as z from "zod/mini";
const envelope = z.object({ map: SourceMapSchema });
```

Use a failed `safeParse` result's `error.issues` to inspect validation errors,
and package errors' `kind` where applicable. Do not rely on `instanceof` a
classic `ZodError` for Mini validation errors.

## Shared fields

Required root fields: `format`, `id`, `title`, `layers`, `nodes`, `scenarios`.
Layer keys, node/edge identifiers and references use
`^[A-Za-z][A-Za-z0-9_-]*$`; the map's own `id` is any nonempty string.
Nodes, lanes and concept groups refer to a declared layer key.

| Field                                                        | Meaning / default                                                                              |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| `layers`                                                     | Record of layer id → `{ label }`; no built-in layer vocabulary                                 |
| `nodes`                                                      | Record of `{ label, layer, kind?, lane?, tag?, mono?, fail?, custom? }`                        |
| `lanes`                                                      | Record of `{ label, layer }`; defaults to `{}`                                                 |
| `frames`                                                     | Record of `{ label, showWith }`; defaults to `{}`, `showWith` to `[]`                          |
| `edges`                                                      | Record of `{ from, to, label?, dashed? }`; defaults to `{}`                                    |
| `definitions`, `code`, `callouts`                            | Default to `{}`                                                                                |
| `concepts`, root `deeper`                                    | Default to `[]`                                                                                |
| `conceptScenario`                                            | Optional; defaults in rendering to the first scenario                                          |
| scenario `display`                                           | Existing defaults: counter/edge badges on, node badges off, progressive edges, incremental log |
| step `show`, `current`, `edges`, `defs`, `sources`, `deeper` | Default to `[]`; no visibility is inferred                                                     |
| hop `log`                                                    | Defaults to `[]`                                                                               |
| scenario `variables`                                         | Optional names, in display order, that hops may set                                            |
| hop `set`                                                    | Optional record of variable → value after the hop; see below                                   |

Scenarios require id, label and at least one step; steps require id, title and
text. Flow and whole-map summaries remain optional. Concept sources are optional.
Root `deeper` entries are `{ title, href, why }`; step links are `{ title, href }`.
Source links are `{ label, url }`.

A value in `set` is a number, a string, a boolean or a list of at most 12 of
these. Names in `variables` and keys in `set` can be IDs or dotted ID
paths like `burner1.heat`. Leading, trailing and consecutive dots are invalid.
Setting a name that `variables` does not list is an error.

### Node kinds

Node `kind` names a `kinds` row `{ label, icon?, color?, shape? }`. Colour is `#rrggbb`.
Shapes are `box` (default), `rounded`, `circle`, `diamond`, `initial`, `final` and `bar`.
The last three hide text, retain the accessible label and forbid icons. See [door](https://github.com/metronforge/concept-map/blob/main/examples/door/shapes.json).

```json
{
  "kinds": {
    "store": { "label": "Storage", "icon": "database", "color": "#39766b" }
  },
  "nodes": {
    "orders": { "label": "Orders", "layer": "service", "kind": "store" }
  }
}
```

Built-ins are `database`, `cloud`, `service`, `server`, `script`, `queue`, `user`,
`browser`, `file`, `message`, `clock` and `lock`. A map's optional `icons` record
takes precedence. Each id maps to `{ path }` with SVG path data starting with
`M` or `m` (up to 2,000 characters). Draw strokes on a 24 × 24 grid.
Each table allows 100 entries. Unknown references are errors.
Allow 26 extra units in a hand-drawn box for the 20-unit icon and gap.
See the [coffee example](https://github.com/metronforge/concept-map/blob/main/examples/coffee/kinds.json).

### Arrow kinds

Edge `kind` names an `edgeKinds` row `{ label, color?, line? }` (up to 100 rows).
The label is accessible text. Colour is `#rrggbb` and can be overridden with
`--cmap-edge-kind-<id>` on the figure. Line is `solid`, `dashed` or `dotted` and overrides `dashed`.
See the [agent example](https://github.com/metronforge/concept-map/blob/main/examples/agent/map.json).

### Layout hints

Set `layout.routing` to `"right-angled"` to request [right-angled arrows](https://github.com/metronforge/concept-map/blob/main/docs/LAYOUT.md#right-angled-arrows)
in automatic layout. You can specify it with or without hints.

An optional `layout.hints` array states layout intent in source order. Each hint
defaults to `"strength": "preferred"`; explicit `preferred` is also accepted.
Use `"strength": "required"` when layout must refuse an engine that cannot honour
the hint. Diagnostics identify its path, kind and referenced ids.

`pin` gives the centre of a box in drawing units. The centre stays fixed as
the box changes size to fit its label. A map may pin each node once; unknown
nodes and repeated pins are reference errors.

```json
{
  "layout": {
    "hints": [
      { "kind": "pin", "node": "cashier", "at": [240, 120] },
      {
        "kind": "pin",
        "node": "guest",
        "at": [80, 120],
        "strength": "required"
      }
    ]
  }
}
```

The checker reports a preferred pin's distance from the drawn box centre and
judges whether the drawing keeps shared sketch ranks and within-rank order.
Affected preferred pins have `holds: false`; a missed preference adds no hard
defect. A required pin holds when the centre is at the requested point within
the measurement tolerance. For preferred sketches, dagre and ELK supply starting
positions to the same shared solver and checked routing pass.

On the six frozen sketches at natural size, ELK keeps 29 of 32 within-rank
pairs and 438 of 460 rank pairs. These measured
results do not promise the same agreement for every map; preferred pins may
move or lose order. Use `required` for exact positions. See
[sketch guarantees and measurements](https://github.com/metronforge/concept-map/blob/main/docs/LAYOUT.md#sketches-with-preferred-pins).

`sameRank` names at least two distinct nodes. With direction `down`, their box
`y` coordinates must agree (a row); with direction `right`, their `x` coordinates
must agree (a column). Widths and heights may differ.

```json
{
  "layout": {
    "hints": [
      { "kind": "sameRank", "nodes": ["cashier", "barista"] },
      {
        "kind": "sameRank",
        "nodes": ["guest", "milk"],
        "strength": "required"
      }
    ]
  }
}
```

`free` names an edge that must not participate in rank assignment:

```json
{
  "layout": {
    "hints": [
      { "kind": "free", "edge": "reply" },
      { "kind": "free", "edge": "retry", "strength": "required" }
    ]
  }
}
```

Rank exclusion cannot be inferred from a drawing. The checker always reports
`free` with `holds: null` and the message "not verifiable from the drawing",
including for required hints and hand drawings. It never claims the hint is
honoured, and the unknown verdict adds no hard defect. The reading report counts
stated free arrows as returns, even if scenario intent classified them as forward.

For a map with a stated `free` hint, `layout()` places the full graph as a
baseline, then places it without the free arrow and routes that arrow around
the boxes. It accepts the new drawing only when it adds no hard defect in the
raw or refined check. Otherwise a preferred hint is listed as unsupported and
a required hint fails. When the map also states `sameRank`, the groups are
placed afterwards from that drawing, like the other placement-state hints. Derived return-arrow reversal still applies; stated free hints do
not reverse arrows.

`side` names an edge, its `from` or `to` end, and the box side: `top`, `right`,
`bottom` or `left`. For example:

```json
{
  "layout": {
    "hints": [
      { "kind": "side", "edge": "order", "end": "from", "side": "right" },
      {
        "kind": "side",
        "edge": "order",
        "end": "to",
        "side": "left",
        "strength": "required"
      }
    ]
  }
}
```

The checker reads the edge's first or last path point and the referenced node's
box. The point must lie on the named boundary segment, including its corners;
only floating-point roundoff is allowed. Empty or disconnected paths do not
honour a side hint. Self-loops have two ends, checked independently. Conflicting
required sides for the same edge end are rejected before source placement,
with both hint paths in the error.

ELK supports preferred and required `side` hints through fixed-side ports,
including either end of a self-loop. Required sides take precedence over
conflicting preferred sides; among conflicting preferences, the first wins.
Hinted loops retain the engine route so compact loop routing cannot change
their endpoints. The [side-hints example](https://github.com/metronforge/concept-map/blob/main/examples/side-hints/README.md)
shows a loop attached to the top of a box.

### Stated relations

Four hints state how boxes relate to each other instead of where they are.
They have the same `strength` as the other hints. Every node id must exist;
one hint may not name a node twice. The same node may appear in several hints:
they are then redundant or contradictory, which layout reports, not a
reference error.

```json
{
  "layout": {
    "hints": [
      {
        "kind": "relation",
        "node": "pay",
        "side": "right",
        "of": "order",
        "gap": 24
      },
      { "kind": "align", "nodes": ["order", "pay", "done"], "same": "y" },
      { "kind": "between", "node": "cashier", "of": ["guest", "barista"] },
      { "kind": "equalSpacing", "nodes": ["a", "b", "c", "d"], "axis": "x" }
    ]
  }
}
```

- `relation` puts `node` to the `right`, `left`, `above` or `below` of `of`.
  `gap` is the distance between the facing edges: at least `gap`, or exactly
  `gap` with `"exact": true`. Without `gap`, the gap is the layout's spacing on
  that axis: 64 along the rank direction, 32 across it.
- `align` puts two or more boxes on one line: `same: "x"` is a vertical line,
  `same: "y"` a horizontal one. `anchor` is `centre` (default), `start` (left
  or top edge) or `end` (right or bottom edge).
- `between` puts the centre of `node` `k/n` of the way from the centre of the
  first node of `of` to the centre of the second. `at` is `[k, n]` with
  `0 < k < n ≤ 64`, default `[1, 2]`, the midpoint. `axes` is `["x"]`, `["y"]`
  or both (default).
- `equalSpacing` keeps three or more boxes in the stated order along `axis`
  with equal gaps between facing edges, each at least the layout's spacing on
  that axis.

Distances are in drawing units and must be multiples of 1/64, the layout grid.
Layout treats these hints as exact equalities and inequalities on that grid; a
`between` with no exact point within 32 units may be half a grid step off.
A midpoint between two pinned boxes an odd number of grid steps apart can
produce `grid`: an independently checked certificate proves that the equalities
have no solution on the 1/64 grid. Other exact conflicts can produce a checked
`contradiction`, even when a nearby drawing passes the tolerance below. A certificate proves
infeasibility only for its recorded model, including the measured box sizes,
required hints, pins, same-rank groups and lane structure; it does not prove
that every tolerant drawing fails.

Required stated relations that cannot be placed throw `StatedRelationsError`.
Its `data.status` is `contradiction` for a checked source-model certificate,
`grid` for equalities with no grid solution (the supporting hint paths are
reported; the grid certificate stays internal),
`branch` when the source model has a checked grid point but placement failed
under the engine's choices, `undecided` when no grid placement was found without
such a proof, or `routing` when boxes were placed but arrows could not be routed.
A feasible placement is a candidate, not proof of a unique solution. See
[placement limits and errors](https://github.com/metronforge/concept-map/blob/main/docs/LAYOUT.md#stated-relations).

The checker judges each relation from the drawing alone, with a tolerance of
1/128 unit, so hand drawings off the grid can pass: `relation` measures the
facing-edge gap; `align` the spread between the largest and smallest anchor;
`between` the distance of the centre from its stated position on each axis;
`equalSpacing` how far each gap is from their mean.

Support through `layout()`:

| Hint                                           | Dagre                                             | ELK                                               |
| ---------------------------------------------- | ------------------------------------------------- | ------------------------------------------------- |
| `sameRank`                                     | preferred and required, through the shared solver | preferred and required, through the shared solver |
| `side`                                         | unsupported                                       | preferred and required                            |
| `free`                                         | preferred and required, through shared routing    | preferred and required, through shared routing    |
| `pin`                                          | preferred and required, through the shared solver | preferred and required, through the shared solver |
| `relation`, `align`, `between`, `equalSpacing` | preferred and required, through the shared solver | preferred and required, through the shared solver |

Hints of different kinds combine. Every map is placed in two steps: first
preferred pins (the sketch stage), or else free arrows, or else the plain
engine; then stated relations, same-rank groups and required pins together,
from that drawing. A
required hint that is supported alone stays supported next to preferred hints
of other kinds, and a preferred hint that layout drops does not change how the
others are treated. One exception: on a map with preferred pins, a `free` hint
goes to the engine, and an engine that cannot exclude an arrow from ranking
reports it as unsupported. Such a dropped `free` hint has no effect on the
drawing: the map is laid out as if the hint were absent.

The placement state loads only when a source map states a `sameRank` hint,
a required pin or a stated relation. It follows engine placement, including
for custom engines. Boxes move to the point nearest the engine drawing that
keeps lane order and containment; a box that no hint names moves only when it
must. The engine's arrow directions are a starting point, not a requirement:
a group whose members the engine joined by a forward path is placed side by
side when the arrows can be routed. A group spanning different lanes
contradicts the lane order. Required groups fail with the hint path and the
conflicting source paths; preferred groups are dropped with
`reason: "contradiction"`.

A preferred stated hint may add crossings if it reduces hard defects, and is dropped if it adds hard defects.
Arrows attached to moved boxes first route through channels around the placed
boxes. If that adds a hard contact, layout tries stretching the engine routes.
If both routes fail, a required group throws a routing error naming the hint
and arrow; a preferred group is dropped with `reason: "unsupported"` and arrow
ids in `conflicts`. Dropped groups leave no movement behind. Unsupported
required `side` hints fail before engine placement.

`check(source, resolved)` independently judges the specified geometric
constraints from source hints, lanes and resolved geometry. Geometric hints
have boolean `holds` values; `free` has `holds: null`. A missed preferred hint
is not a hard defect; a missed required geometric hint is. The checker does
not compare all semantic content of the two maps, establish uniqueness or
certify visual quality. Successful layout is also no proof of visual quality.
`intent: false` disables derived scenario preferences, not stated hints.
Raw placer capabilities describe engine placement alone; the placement state
provides same-rank support afterwards.

To receive unsupported preferred hints through the public API, use
`layout(source, engine, { onUnsupportedHints: hints => console.warn(hints) })`.
The callback receives their kind, strength, references, `origin: "stated"` and
source path, once per layout call, describing the final pass when narrow layout
is also needed. The exported `UnsupportedHint` type allows these reasons:

- `unsupported`: an engine capability refusal or a routing refusal. Routing
  refusals include a message and conflicting arrow ids.
- `contradiction`: a checked conflict, with source paths or arrow ids in
  `conflicts`. Cycle diagnostics preserve checked cycle order. A conflict
  involving a preference does not prove that the required source constraints
  are contradictory.
- `undecided`: placement found no answer; this proves nothing about feasibility.

These diagnostic fields are optional in the type for compatibility; producers
always fill `reason`. They are not source-map fields.
It is not called for hand-drawn maps or maps without unsupported hints.
An unsupported hint can happen to be honoured by the drawing; this callback
distinguishes engine support from the checker's geometric verdict.

Resolved and hand-drawn maps retain hints as metadata. Layout and refinement
keep their supplied boxes and routes, even with conflicting hints; `check` still
judges each geometric hint against that geometry; free hints remain unverifiable.
Maps without `layout` keep their existing output. This is an additive format-3
field; maps using hints need a package version that includes it.

## Geometry

| Field                     | Source               | Resolved                                              |
| ------------------------- | -------------------- | ----------------------------------------------------- |
| root `measurement`        | Absent               | Optional text measurement record                      |
| root `viewBox`            | Absent               | Required `[width, height]` or `[x, y, width, height]` |
| node `box`                | Absent               | Required `[x, y, width, height]`                      |
| lane `y`, `h`, `x`, `w`   | Absent               | `y`, `h` required; `x`, `w` optional                  |
| frame `box`               | Absent               | Required box                                          |
| edge `path`, `badge`      | Absent               | SVG `path` required; badge point optional             |
| edge `label`              | Optional text string | Optional `{ text, at: [x, y] }`                       |
| scenario `repeatBadges[]` | `{ edge, step }`     | `{ edge, step, at: [x, y] }`                          |

An edge `path` must be complete SVG 2 path data that starts with a moveto:
`check()` parses every character and throws, naming the edge and the
position, on stray punctuation, a trailing or doubled comma, numbers after
`z`, or arc flags other than a single `0` or `1` (compact flags such as
`A10 10 0 0110 20` are valid). Browsers silently draw only the part before
such an error, so a malformed path is never repaired or checked as clean.

Source schemas reject geometry. The two exported JSON Schemas describe author
input, including optional fields with defaults. Zod parsing supplies those
defaults and validates layer references. Other cross-reference checks remain the
host adapter's responsibility (D7); JSON Schema alone cannot check references.

### Coordinate space and display viewport

Map geometry uses mathematical drawing coordinates. A required pin names a node
centre in that space; choosing a display viewport does not move that centre.
Resolved `viewBox` accepts `[width, height]` (origin `0, 0`) or
`[x, y, width, height]`. Width and height must be positive; the origin may be
negative. For example, `[-40, -20, 300, 200]` displays x from -40 to 260 and y
from -20 to 180. Node boxes, routes, labels and frames keep their coordinates.
Lane x defaults to the viewport's left edge plus 6; lane width defaults to the
viewport width minus 12. Display fitting uses the width, independently of origin.

No migration is needed for existing maps: two-number viewports retain their
meaning and rendering. Tools reading resolved geometry must accept either tuple
length and use the last two numbers as width and height.

### Text measurements

`measurement` is the only optional field added to resolved maps. It contains
`name` (for example `font-table`, `dom`, or a host's measurer name) and `labels`,
a record keyed by arrow id. Each entry has `width` and `height` in map units.
Browser measurements may also have `left` and `ascent`, the bounds relative to
the text baseline, `padding` for paint outside the text line box,
`uncertainty` for boundary measurement error in map units, and
`wrap: { lines, lineHeight }` for wrapped text.

These values let `refine(map, measurer)` retain each label's centre when its
font changes, including after serialization. Refinement updates the record.
Maps without it remain valid; refinement uses font-table sizes to recover
their original label centres. The quality checker measures text independently
and never uses this record as proof that a drawing is good.

## Text and migration from format 2

1. Set `format: 3`; rename root `spread` to `id`, retaining its value.
2. Declare every used layer in `layers`. Keep arbitrary domain-specific keys;
   nodes, lanes and concept groups refer to those keys.
3. Replace pre-rendered HTML in step text/fix, whole-map text, definition text,
   concept short text and root deeper why with plain text and inline marks:
   `` `code` ``, `*em*`, `**strong**`. Escape literal backslashes, asterisks and
   backticks with a backslash outside code spans. Decode HTML entities first;
   HTML-looking strings now display literally and are escaped by the renderer.
   Labels, code lines and link labels remain literal text without inline marks.
4. Retain geometry for resolved maps. A source map omits geometry entirely.
5. Replace host colour assignments with `--cmap-layer-<id>` on both figure and
   concept containers. The fallback is `--cmap-layer`. Concepts and nodes now
   use the same declared layer; `app` no longer maps implicitly to `test`. Frame outlines now use `--cmap-frame` (formerly `--cmap-runner`),
   successful code lines use `--cmap-success` (formerly `--cmap-server`),
   and failure styling retains `--cmap-fail`.
6. Consumers of `derive()` read step-panel `text` instead of `html`, and treat
   it as inline source text, not pre-rendered markup.

Use the same parsed resolved map for server rendering and browser playback.
The generic `mapSchema(leaf)` kernel now also uses format 3, generic layers,
`id`, defaults and direct root deeper leaves; book adapters must migrate in
their own repository. Links remain structured data, never inline HTML. Hosts
must still validate cross-references.

Every link in map content (concept and step sources, code sources, step and
map "go deeper" links) passes one URL policy when rendered, on the server and
in the browser alike. Relative URLs, queries, fragments and `//host` links are
kept; absolute URLs must use `http`, `https` or `mailto`. Any other scheme,
such as `javascript:`, `data:` or `vbscript:`, is refused, also when written in
mixed case or padded with spaces, tabs, newlines or control characters. A
refused link renders as its text in `<span class="unsafe-link">`, without
`href`. The policy reads the text only; it never fetches a link. Hosts cannot
widen it; maps that used other schemes must switch to one of the three.

The optional top-level `direction` is `down` or `right`. It selects the layout axis
for both engines; omission keeps the downward layout. Resolved maps retain their
supplied geometry.
