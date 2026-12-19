# Layout for format 3

The [proposed exact placement specification](https://github.com/metronforge/concept-map/blob/022bff7/docs/exact-placement/README.md)
defines the mathematical contracts under review in issue #318.

Layout is an explicit asynchronous step before rendering. Install the engine
you intend to use; neither engine is loaded by the package root or player.

```ts
import { layout } from "@metronforge/concept-map/layout";
import { dagreEngine } from "@metronforge/concept-map/layout/dagre";

const resolved = await layout(source, dagreEngine);
```

Engines are objects: pass `dagreEngine` itself, without calling it.
Alternatively import `elkEngine` from
`@metronforge/concept-map/layout/elk` and pass it as the second argument.
The optional peers are `@dagrejs/dagre@^3.1.3` and `elkjs@^0.12.1`.
`layout()` requires an explicit engine; dagre is the recommended starting
choice. The custom element also requires a choice for source maps: set
`layout="dagre"` or `layout="elk"`, or supply an `element.layout` callback.
See [integration](INTEGRATION.md).

## Validation boundary

Before measuring or calling an engine, `layout()` parses the map and checks
every node, lane, edge, scenario, step, definition and code reference. Errors
include a source path and unknown ID, for example:

```text
scenarios[0].steps[1].show: unknown node “gest”
```

Scenario IDs and step IDs within a scenario must be unique. Concept step links
use their explicit scenario, then `conceptScenario`, then the first scenario.
`validateReferences()` is also available for already parsed maps.

Fully resolved maps retain their hand geometry after validation; partial geometry
is rejected. The input is never mutated. A resolved map with an invalid reference
is rejected, even if the renderer previously tolerated it. Schema parsing alone
does not provide this semantic validation.

## Measurement

The default DOM-free measurer uses a committed DejaVu Sans advance table covering ASCII, printable Latin-1, Latin Extended-A,
Greek/Coptic, Cyrillic and General Punctuation,
a fixed mono advance and a conservative one-em fallback for other characters.
It measures plain text without evaluating markup. It is deterministic, but cannot
guarantee a match to arbitrary host fonts. The font attribution is shipped beside
the table. Node boxes also reserve space for tags and scenario-specific labels.

For host-font measurements, wait for fonts to load and inject the browser adapter:

```ts
import { createDomMeasurer } from "@metronforge/concept-map/layout/browser";

await host.ownerDocument.fonts.ready;
const resolved = await layout(source, dagreEngine, {
  measureLabel: createDomMeasurer(host),
});
```

The host must be connected and visible, with the intended `--cmap-font-sans`
and `--cmap-font-mono` values. Measurement removes its temporary elements.
Different fonts or measurers can produce different geometry.

### Layout for a known width

Pass `widthEm` to reserve space for text that grows relative to a map when
the drawing shrinks to its container. The value is the available width divided
by the intended on-page arrow-label font size, in the same units. For example,
a 360 px container with 16 px arrow text has `widthEm: 22.5`.

```ts
const narrow = await layout(source, dagreEngine, { widthEm: 22.5 });
```

The width must be finite and positive. When the natural drawing is wider,
layout uses its scale to reserve larger text in a second engine pass, then
refines arrow labels and step numbers at the returned drawing's scale using
the shared placement stage. Engine calls are bounded at two: some graphs
cannot fit their text at the requested width. The result remains a proposal;
check it with the actual drawn font before choosing it over panel labels.
`strict` checks using the final scale and the supplied measurer.

Omitting the option, or supplying a width at least as large as the natural
drawing, preserves the default result. Resolved hand drawings retain their
geometry even when a width is supplied. With a `narrowLayout` callback, the
player requests and checks a narrow candidate when the wide drawing cannot
be selected. Custom elements with a source map and an explicit engine attribute
supply that callback automatically. See [integration](INTEGRATION.md).

### Node text containment

Node occupied extents accept optional positioned text measurements. Without a
measurer they retain the rectangle and attachments and mark text as `unmeasured`;
they do not load font tables. Supplied bounds are unioned across all base and
scenario labels and tags. The extent records `measured` only when every supplied
variant is measured, otherwise `estimated`. The caller must supply bounds at the
current node positions and displayed text size. Automatic text containment is
promised only with a supplied measurer; unmeasured text is assumed to fit.

`checkNodeText(source, resolved, measure?)` lists node labels and tags that extend
beyond actual resolved node boxes, including the base text and every scenario override.
An empty override produces no label finding. It is a separate soft verdict:
`hard`, contact bands and `strict` rejection are unchanged. `check()` and
`LayoutReport` do not include it; callers request this check separately.

Each finding contains `node`, `scenario` (`null` for base text), `kind`, `text`,
`overflow` (`left`, `top`, `right`, `bottom`), `measurement` and `uncertainty`.
Overflow and uncertainty use the measured text's own em. Nominal overflow is
listed even within the allowance. The default `estimated` bounds use font tables,
SSR text anchors and the default CSS font floors. They collapse SVG whitespace
and include tag letter spacing.
They describe markup before the browser fits tags; host CSS, custom fonts and
narrow-screen scaling can change the result. Zero uncertainty means that the
adapter supplied no allowance, not that the estimate is exact.

The optional third argument, `measure(variant)`, supplies independent positioned
bounds for each requested node/scenario/kind/text variant. Return `{ box: [x, y, w, h],
fontSize, measurement, uncertainty }` in map units (`TextMeasurement`, also named
`NodeTextMeasurement` for node callbacks). The estimating and browser adapters
share this data contract. Use `measured` only for real
font measurements, after `document.fonts.ready`, in the variant's fitted position.
The callback owns font access and fitting; `measureLabel` continues to control
arrow-label contacts, independently of node text. The checker does not read
saved text measurements or trust a layout engine's fit claim. Automatic player reporting is not provided; request a report explicitly:

```ts
import { checkNodeText } from "@metronforge/concept-map/layout";
import { createNodeTextMeasurer } from "@metronforge/concept-map/layout/browser";

const measureNodeText = await createNodeTextMeasurer(player.root, player.map);
const textFit = checkNodeText(player.map, player.map, measureNodeText);
```

The adapter waits for `document.fonts.ready`, then measures each variant in an
invisible SVG node clone with the player's styles and tag fitting. It removes
each clone even if measurement fails, without navigating the player. Bounds and
font sizes use SVG map units, so narrow drawings retain the same em convention.
The allowance is 1/64 em; it is not a guarantee of font accuracy. The player must
be connected and visible. Run the check immediately after awaiting the adapter;
request it again after changing fonts, width, styles or the map.

For automatic maps, initial arrow-label and number placement, joint-sketch
annotation placement and final width refinement use the same measurer supplied
to `layout` for node sizing. Width refinement recomputes the occupied text bounds at the returned drawing's scale.
Positioned estimates include every scenario label and tag, with supplied ink
offsets and ascents, in the shared node occupied extent. Positioning uses only
the supplied measurer; fallback font tables stay in the estimating adapter.
These remain `estimated` bounds: they combine host font metrics with
server-rendered text anchors, rather than measuring a live node.
Automatic layout and joint-sketch resolution include those bounds when
constructing the viewport, before translating the drawing. The shared resolver
accepts a bounds function; without it, only rectangles and attachments contribute
to node extents. It does not import text positioning or font tables. Required
pins keep their coordinates while the viewport includes the supplied ink.
Hand drawings retain their coordinates. Joint-sketch acceptance also passes these
bounds into the shared viewport check at each drawing's own width. It rejects a
candidate that newly clips a node text variant, while allowing existing clipping
to remain or be repaired. This guard does not resize the viewport or guarantee
containment for arbitrary host fonts throughout automatic layout.
When checking the refined candidate against the engine fallback, joint-sketch
acceptance uses the same occupied text bounds as annotation placement. This
keeps its contact verdict tied to the drawing that refinement actually produces.
Raw and refined sketch acceptance also check arrow labels and numbers against
the occupied node extents, including every scenario text variant. A new hard
annotation contact rejects the candidate; an existing contact may remain or be
repaired. These internal guards keep the public hard report unchanged.

### Refinement after fonts load

`Measurer` is an object with a `name` and `measure(text, style)` method.
`fontTableMeasurer` is the server adapter. Both `layout` and `check` accept
this object or the existing plain function in `measureLabel`.
`createDomMeasurer(host)` keeps returning a plain function.

```ts
import { refine, check } from "@metronforge/concept-map/layout";
import { domMeasurer } from "@metronforge/concept-map/layout/browser";

await host.ownerDocument.fonts.ready;
const measurer = domMeasurer(host);
const drawn = refine(resolved, measurer);
const report = check(source, drawn, { measureLabel: measurer });
```

`domMeasurer` reads the player's actual arrow-label font and wrapping when
markup is present, and otherwise uses the host's font variables. The player
refines after fonts become ready, after later fonts load and on resize.
`player.map` retains the refined geometry and all semantic arrow labels,
including labels currently presented in the panel. DOM code still handles text wrapping,
node-text fitting and the SVG's size; only the core chooses arrow-label and
step-number positions.

Measurements may include `uncertainty`, an allowance for Euclidean boundary displacement in
map units. The DOM adapter uses 1/64 of the rendered font size for subpixel
measurement differences. This is an allowance, not a guarantee that different
fonts have equal metrics. The checker adds the allowances of the text blocks
in a contact: it calls the contact `clear` or `defect` only when the whole
gap interval lies in that band, otherwise `tight`. Each recorded contact
includes its nominal `gap` and, when nonzero, `uncertainty`, both in em.
The checker measures independently; it never trusts saved uncertainty.
Font tables and legacy functions omit the allowance, preserving their reports.
Uncertainty applies only to contacts involving text. Step numbers against
boxes or other step numbers remain exact.

Boxes, arrows, labels, lanes and frames are always painted (unrevealed ones
as ghosts), but a step number is painted only in the states that show it: one
scenario, in step mode at one step or in whole-map mode. Two step numbers are
checked against each other, and kept apart by number placement, only when
some state paints both; their contact names that state in `when`, with
`scenario` and, in step mode, `step`.

`refine` is pure: it returns a new map. Without recorded measurements, it keeps
authored label anchors and records the measured sizes. Later refinements preserve
label centres using the previous measurements. It moves a step number only when it covers measured text, its paint clearance, or a node box. It uses the
existing outward candidate search. Node boxes, lanes, frames, paths and the
view box stay unchanged. It does not fix lines crossing labels or overlapping
numbers; `check` reports remaining defects. Measurement provenance occupies
one optional resolved field, described in [FORMAT](FORMAT.md#text-measurements).

The optional third argument, `refine(resolved, measurer, nodeText)`, supplies
positioned node text bounds for annotation placement. The `NodeTextMeasurer`
callback, `nodeText(nodeId)`, returns all nonempty base/scenario label and tag
measurements as a readonly `TextMeasurement[]`. Supply bounds at the current node
positions, fonts and displayed text size. Refinement uses the shared occupied
extent both to decide which annotations can stay and to place those that move.
Clear annotations keep their anchors. Without this argument, node text is
unmeasured and assumed to fit its box. Refinement does not load font tables or
measure node text itself. The browser player supplies real-font bounds by default
once fonts are loaded, and refreshes them on drawing, container and font changes.

Browser callers can obtain this input from the connected drawing:

```ts
import { nodeTextBounds } from "@metronforge/concept-map/layout";
import { createNodeTextMeasurer } from "@metronforge/concept-map/layout/browser";

const measure = await createNodeTextMeasurer(player.root, player.map);
const nodeText = nodeTextBounds(player.map, measure);
const refined = refine(player.map, measurer, nodeText);
```

`nodeTextBounds(source, measure)` adapts a positioned variant measurer to the
per-node callback used by occupied extents. It includes every nonempty base and
scenario label/tag, preserving the measurement origin and uncertainty. In this
example the browser measurer waits for fonts and supplies `measured` bounds. Use
it immediately and recreate it after map, font, style or width changes. The
player supplies this argument automatically during browser refinement.

### Arrow labels in the panel

After refinement, `labelsInPanel(resolved, report)` returns true for hard
arrow-label contacts with lines, boxes, other labels or step numbers. Tight
contacts and unrelated defects do not trigger it. The player checks again on
resize and font changes. Labels return to the drawing only when it is clear
and the container is at least 1 em wider than when they moved to the panel.
That em uses the drawn arrow text's size, so a small resize near the boundary
does not repeatedly switch presentations. Boxes, lanes, frames, routes and
the view box stay fixed.

```ts
import { labelsInPanel } from "@metronforge/concept-map/layout";
import { derive, renderSvg, renderPanelParts } from "@metronforge/concept-map";

const frame = derive(drawn, state, {
  labelsInPanel: labelsInPanel(drawn, report),
});
const svg = renderSvg(drawn, { frame });
const panel = renderPanelParts(drawn, frame);
```

The selected frame has `panel.arrowLabels`, an ordered list of `{ step, text }`.
In step mode it contains the current step's labelled arrows, in authored order.
Whole-map mode groups labels beneath each step title. An arrow used again appears
beside each step that uses it. Empty labels produce no rows. Inline code, emphasis
and strong text use the same escaped renderer as step explanations.

The SVG label group becomes hidden and excluded from the accessibility tree;
the text appears once in the panel. Hidden SVG elements remain available for
measurement, so resizing can restore the drawing. Width and font changes update
only label rows, preserving keyboard focus, playback, and the flow log.

`check` judges the geometry supplied to it. To check a presentation with labels
in the panel, copy the resolved map and omit its edge `label` fields; keep the
original labels for rendering the panel. The browser acceptance checks read which
SVG labels are actually visible before constructing that drawing.

Node step numbers mark a scenario's visits to a node. The k-th visit to the
same node in a scenario sits k row steps (20 units at the arrow-label size)
left of the box's top-right corner, so repeated visits stay separate. The
checker compares them with labels, with other boxes, with step numbers painted
at the same time and with callout markers. Their intended contact with their
own node is not a defect, but a row that runs past the box's left edge is
reported as `node-row-end:<node>`. Layout does not yet reserve room for these
numbers at the displayed text size, so it does not choose between drawings on
those contacts; `check` still reports them. Curves and arcs are checked as
chords within 1/1024 unit of the path, a bound subtracted from every gap;
paths without a stroke contribute no line segments.

## Port contract

`LayoutEngine.layout(LayoutGraph)` returns a promise of `LayoutResult`.
The graph contains measured nodes, directed edges with optional measured labels,
and lanes in declaration order. Results contain node/lane boxes and edge
polylines; optional edge label positions are centres. Coordinates must be finite,
boxes positive, IDs complete and exact, and nodes must fit their measured sizes
and assigned lanes. Lanes follow the declared direction: top to bottom for `down`, left to right for
`right`. Unassigned nodes follow them.

Both adapters accept the source map’s optional `direction: "down" | "right"`;
omission means `down`. This sets the axis, not a required order for cyclic graphs. ELK uses native layered partitions and
orthogonal routing. Dagre lays out the graph, stacks lane groups, translates
within-lane routes and generates orthogonal cross-lane routes. Empty lanes reserve
space via internal anchors. These are constraints, not claims about visual quality.
The resolver derives frames, labels, badges, repeat badges and the viewport.

Regenerate the table with `python3 scripts/font-metrics.py` (Pillow) and format
it with Prettier. The browser regression loads the pinned DejaVu Sans fixture,
so its five-percent Cyrillic tolerance is independent of installed host fonts.

Both adapters try compact self-transitions on all four sides of each node,
keeping measured labels beside their loops and checking neighboring node boxes
and earlier loops with a twelve-unit margin. If a crowded graph has no clear
compact candidate, the adapters retain the original engine routing for all
self-transitions in that graph. This conservative fallback preserves existing
routes instead of introducing known collisions; it is not general obstacle
routing, and those exceptional loops may be larger than their nodes.

Internally, pure measurement builds one `LayoutProblem` for every placer:
measured nodes and arrow labels, lane groups, and typed constraints. Direction
is preferred; ordered, disjoint lanes containing their assigned nodes are
required. Both built-in placers declare these capabilities. The existing
`LayoutEngine` interface and adapter exports are unchanged; custom engines
are bridged using the direction and lane obligations of that interface.

An internal capability declared as a strength applies to both derived and
stated constraints. An adapter can instead declare the strengths separately,
for example `free: { stated: "required" }`: that promises rank exclusion only
for stated free hints, while derived free constraints remain unsupported.
An omitted origin has no support; it never inherits the other origin's strength.
This lets an adapter add literal rank exclusion without claiming that its
existing derived reversal excludes edges from ranks. Both built-in adapters
currently declare `free: {}`, supporting neither origin directly. The shared
layout pipeline supports stated `free` hints by placing without those arrows
and routing them afterward.

`layout()` places stated `sameRank` groups and required pins after the engine,
in the same on-demand placement state as stated relations. This supports
preferred and required groups with either engine without adding engine rank
options. Rank and cross-axis minimum gaps use the built-in engines' 64 and 32
units. Required lane order and containment take precedence. Boxes move to the
point nearest the engine drawing; moving a box that no hint names costs far
more than moving a group member. Box sizes are always the measured ones, even
when the engine proposes larger boxes. Arrows of moved boxes route through
channels first; stretching their engine routes is checked as a fallback.
When required hints are placed but an arrow cannot be routed, a box in the
corridor between the arrow's ends is kept apart from one of its ends on a
chosen axis and side, and the placement is tried again; single changes come
before pairs of changes, within a small fixed number of tries. Custom engines use the same shared gap
policy. See [hint support and refusals](FORMAT.md#layout-hints). Maps without
same-rank groups, required pins or stated relations do not load this stage.

For drawn rank equality, `check()` uses the same 1/128-unit tolerance as
stated relations: the spread (maximum minus minimum leading edge) of a
`sameRank` group must be at most 1/128 unit. Preferred-pin rank groups already
compare every pair with this tolerance. Larger spreads fail.
This permits small off-grid offsets in hand drawings. Synthesis stays exact
on the 1/64 grid; preferred-pin group membership still uses rounded sketch
ticks, and within-rank order still follows the sketch's cross-axis order.

The first scenario supplies preferred node order, main-path arrows, and
return arrows that should not influence ranks. Dagre uses the node order
when inserting nodes into its graph, guiding where it breaks cycles. This
is a preference, not a guarantee of ranks. Dagre reverses return arrows for
ranking, then restores their travel direction; self-loops remain outside rank
assignment. Dagre gives every main-path arrow a higher weight, including
reversed returns, to favour shorter, straighter routes. ELK gives main-path
arrows higher straightness priority during node placement. ELK uses scenario
node order to guide cycle breaking and gives forward arrows higher direction
priority. Required lane order takes precedence. Like dagre, it reverses return
arrows for ranking and restores their travel direction afterwards. Both adapters
keep this derived reversal preference; reversing an arrow still lets it
influence ranks. For maps with stated `free` hints, `layout()` places again
without the free arrows and routes them around the placed boxes, then places
any `sameRank` groups in the placement state. It uses the routed drawing only if raw and
refined checks find no new hard defects. Otherwise preferred hints are listed
as unsupported and required hints fail.

### Sketches with preferred pins

ELK and dagre supply starting positions to the same shared sketch pass. ELK
also uses interactive layering and node placement for its starting drawing.
Pin centres on the same rank tick suggest a preferred row or column; sketch
order and distance to pins guide the relation solver. After fitting labels to
the available width, layout compares the existing drawing with one certified
joint proposal over both axes. It selects that proposal only when neither raw
nor refined hard defects, crossings or order counts worsen and at least one
improves. With those counts tied, lower pin distance or fewer bends can decide.
Natural drawings also preserve their previous bend ceiling. Otherwise layout
keeps the existing drawing, including its reserved label geometry.

On the 23 book sketches at natural size, ELK preserves about 90% of within-rank
order (103/114 box pairs) and 92% of rank order (1,440/1,559 pairs), with zero
hard defects and crossings. Within-rank order is the order across a sketched
row or column; rank order is the order along the reading direction. At 39 em,
ELK keeps 99/114 and 1,432/1,559 pairs. Dagre is weaker: 64/114 and 1,289/1,559
at natural size, improving to 79/114 and 1,293/1,559 at 39 em, with remaining
hard defects and crossings. These are measured results on this collection,
not promises for every map. See the [measurements](evidence/sketches/README.md)
and [placement decision](adr/0029-preferred-sketch-placement.md).

Exact positions need `required` pins, which use the shared on-demand solver
with either engine. Preferred pins can move. When their order or rank group
contradicts arrows or lanes, `onUnsupportedHints` reports the affected pins
with `reason: "contradiction"` and the checked cycle in `conflicts`.
`check()` independently judges preferred sketch ranks and within-rank order
from the drawing, marks affected pins `holds: false`, and reports centre
distance. A missed preference is not a hard defect. The callback explains
proposal conflicts; the checker judges the final geometry.

Intent is enabled by default. To compare an engine's graph-only placement
with these preferences, pass `{ intent: false }` to `layout()`. This omits
only the derived order, main path and free-edge constraints; direction and
required lane constraints still apply. The option also applies to the second
layout pass when `widthEm` is supplied. Hand geometry is retained with either
setting.

`npm run comparison:build` builds `comparison-dist/index.html` with both
settings for each engine, a server `check()` report beside every drawing,
and the unchanged hand references where available. Coffee, door and gcd use
the exact sources in `examples/`; the original coffee comparison remains
separately labelled because its source differs from the current example.
The [relations example](../examples/relations/README.md) compares all four stated
relation kinds with both engines. Both intent settings retain stated hints;
`intent: false` removes only derived scenario preferences. Its required equal
spacing and right-of gap combine with preferred alignment and a midpoint.
A successful candidate does not prove uniqueness or visual quality.
The page's reports judge saved geometry with font tables. Players may refine
labels or move them to the panel at the displayed width, so these reports
do not replace the browser acceptance checks.

Before placement, unsupported required constraints name the constraint and
placer in an error. Unsupported preferences are listed in the internal
placement outcome. An engine exception, an unsupported capability, and a
rejected result are separate tagged outcomes. After placement, the
checker verifies lanes from the original source and resolved geometry, even
without `strict`; `check(source, resolved)` uses the same rule. It uses the
renderer's viewport defaults for hand-drawn lanes without explicit widths.
`check()` also lists objects crossing the display viewport in `viewport`, with
one hard defect per object. It compares node and frame boxes, lane boxes,
measured arrow labels, route polylines and the full radius of step and repeat
numbers against all four boundaries. Exact boundary contact is allowed.
Four-number viewports use their stated origin; geometry and required pins
are never translated by the checker.

Direction remains descriptive in the `reading` report. Its existing `edges`,
`forward` and `share` fields count non-self arrows of the first scenario in
travel direction, including returns. Each edge/direction pair counts once.
The flow supplies travel direction; steps supply arrows when the flow has none.

`reading.nonReturn` has the same three fields for arrows not classified as
`free` by derived intent or a stated hint. Use its `share` to judge forward progress without
penalizing intentional returns. Classification comes from the source scenario and hints,
even when the drawing was made with `{ intent: false }` or by hand.
`reading.returns` reports `edges` (non-self return traversals), `backward`
(those travelled against the reading direction), and their `share`.
`selfLoops` separately counts self-loop traversals. Add it to `edges` for the
total number of returns. A return at the same rank is not backward: node
centres must differ by more than the existing measurement tolerance.
All shares are rounded to three decimals and are `null` for an empty denominator.
These are descriptive facts; they add no hard defects or layout requirements.

### Stated relations

Maps that state `relation`, `align`, `between` or `equalSpacing` hints load
one more stage on demand, after the engine and the other hint stages. It
works per axis on exact rows in 1/64 ticks: the hints, required pins,
accepted same-rank groups and lane order are fixed; the engine's coordinates
and the order of boxes that overlap across an axis are kept only as far as
they allow. The heuristic releases engine anchors named by conflicts,
prioritizing the boxes the hints position. It then tries a bounded sequence
of offsets around each released box’s engine position, keeping the first
checked feasible choice. This is not a globally nearest placement and does
not minimize the number of moved boxes or the drawing’s area.

Required relations are placed first and must all hold; preferred relations
follow in source order and are each accepted whole, on every axis they name,
or dropped. A dropped relation reaches `onUnsupportedHints` with `reason`
`contradiction` (with `conflicts` naming the source paths in a checked
certificate) or `undecided`. Arrows of moved boxes are rerouted as for
same-rank alignment. There is no promise that the placement is the most
compact one; settling only tries to keep it close to the engine drawing.
A checked candidate proves feasibility in the placement model; anchoring a
compact candidate does not prove uniqueness. Mathematically determined
coordinates need coincident finite lower and upper bounds, as described in
[the relation explanation decision](adr/0027-two-sided-relation-bounds.md).

The shared stage supports the four stated hint kinds with either built-in
engine, alongside required pins, same-rank groups and lanes. Custom engines
use the same shared stage and gap policy after satisfying the graph port
contract above. It is not a general integer solver: axis order, conditional
separations, bounded row elimination and nearby grid search limit which
placements it can find. A refusal can occur even when a placement exists.

Rerouting after relation placement retains required side hints, free arrows
and exact pins. Before selecting a route, an independent check verifies
required endpoint sides and pin centres, including boxes without arrows.
It also rejects new hard contacts involving arrows, labels or step numbers,
comparing each contact's identity with the drawing before relation placement
rather than comparing only defect totals. If the channel route fails these
checks, the stretched engine route is checked as an alternative. Earlier
stages check only the hints they apply; required pins placed with relations
are checked after that placement.

If routing fails, accepted preferences are dropped one at a time in reverse
source order, with at most one retry per accepted preference. The first
routable set is kept, or the required-only result if all preferences must
be dropped. Earlier placement diagnostics are preserved. Each preference
dropped for routing has `reason: "unsupported"`, the conflicting arrow ids,
and a message saying "arrows could not be routed". This bounded search does
not promise a minimal set of dropped preferences. If required-only geometry
cannot be routed, layout reports a routing failure, not infeasibility.

For automatic maps with stated relations, engine-produced node boxes are
normalized before relation placement. Positions round to the nearest 1/64
unit, with half-tick ties toward positive infinity (including negative
coordinates); widths and heights round up to the grid. The exact solver and
returned boxes use these same values, including boxes no relation moves.
Normalization changes a position by at most 1/128 unit and grows each size
by less than 1/64 unit; text still fits. Solving relations can move positions
further. Final drawing coordinates may share a translation to fit the view
box. Required pin centres remain exact and prevent that translation: if a
pin implies an off-grid leading edge with the normalized size, layout returns
a typed `undecided` refusal. Authored resolved maps and automatic maps without
stated relations keep their existing geometry contract.

Preferred relation and same-rank rows are conditional placement choices.
They stay in the engine placement model but are excluded from the source
model used to classify and independently check contradiction certificates.
Engine lane padding is conditional too. Source lane rows require only that
members of earlier lanes end before members of later lanes start (gap ≥ 0).
Empty lanes between them add no source minimum: the placement model first
keeps **32 drawing units** along the rank axis for each of them
(`EMPTY_LANE_EXTENT`), or the engine padding if larger, as a conditional row
that yields when the source rows need the space. These separation rows name
the last intervening empty lane. The certificate policy records
`emptyLaneExtent: 0`. Whether the empty lanes can then be drawn is checked
with the drawing.
For example, a required gap of 24 is source-feasible even when the engine
reserved 20 units on each side of the boundary. When that padding prevents
placement, layout drops the padded margin while retaining member non-overlap.
If the fitted lane padding then overlaps, the shared boundary is halfway
between the trailing member of the earlier lane and the leading member of
the next lane. Interior empty lanes form a centred block in that free space,
with each lane 32 units wide along the rank axis, or an equal share of the
space when the members leave less. Neighbouring member
lanes trim their padding to leave that block clear. Exterior empty lanes keep
their engine positions and extents (at least 32 units) unless a moved member
lane requires them to move outwards. Nodes without a lane are not moved by
boundary fitting. Padding on the outside member edges remains as drawn by the
engine.
A conflict involving only these preferences and otherwise feasible required
rows is a branch conflict, not a source contradiction.
When its checked proof uses no engine rows, a dropped preference still reports
`reason: "contradiction"`; that diagnostic describes the preference conflict
and does not certify a source contradiction.

Certificate model `concept-map/stated-relations/grid-1-64/v3` records each
row's strength, origin, axis and tier: authored required relations,
contractual pins/same-rank groups/lane structure, or conditional choices.
Source certificates admit only the first two tiers. They also record every
box's measured width and height in ticks, rounded up to the 1/64 grid;
the checker rejects changed sizes or row metadata before checking the exact
weighted sum. Each certificate preserves a detached copy of its required
hints, pins, required same-rank groups, lane order and membership, direction,
and default axis gaps. Its policy records the grid, size rounding, exact centre
pins, leading-edge same-rank alignment, doubled centres and zero lane gap.
The checker compares these inputs as well as checking the weighted rows;
it rejects changed source inputs even if the contradiction still holds.
Certificates are untrusted data: a malformed shape (missing or non-list rows,
an axis other than `x`/`y`, a row on another axis, an unknown row kind,
duplicate rows) or a weight outside the canonical `numerator/denominator`
form (integer numerator, positive denominator, no leading zeros, so `1/00`,
`01/1` and `-0/1` are rejected) makes the checker return `false`; it never
throws on such input.
Engine coordinates, lane margins, preferences and search budgets are excluded
from this proof model, so changing those choices cannot invalidate a source proof.

`check()` supports drawn coordinates and extents (box `x + w`, path points
after relative moves, curves and arcs, label boxes, step numbers, `viewBox`)
within ±10⁹ map units. Outside that domain, or when a derived value is not
finite, it throws a `RangeError` naming the edge, box or step instead of
returning a verdict; a non-finite contact gap is never reported as clear.

The certificate is a statement about the exact grid model, not about
`check()`. A midpoint between two boxes an odd number of grid steps apart
has no exact grid placement, yet a drawing with the midpoint half a step off
passes the midpoint verdict in `check()`, whose tolerance is 1/128 unit.
The midpoint alone can return `undecided` when no grid point is found. An
additional exact alignment to a pinned box can instead yield a checked
`contradiction`, even though both tolerant drawing verdicts pass. Neither
outcome is a verdict about the drawing. Certificates depend on the recorded
measurements and exact source model; changed measurements require a new check.

### Check a drawing

`check(source, resolved)` judges any laid-out map, whether an engine, a hand
drawing or an edited file produced it. Pass a map produced by
`SourceMapSchema.parse(json)` as the first argument. A parsed resolved map can
also serve as the first argument when you check a hand drawing against its own
source fields. The second argument takes a resolved map from `layout()` or
`ResolvedMapSchema.parse(json)`. When `check()` detects missing source defaults,
it throws a `LayoutError` with kind `unparsed-source` and points to the missing
field and the schema to use before calling `check()`.

The report lists separate facts about the drawing.

```js
import { SourceMapSchema } from "@metronforge/concept-map";
import { check, checkNodeText, layout } from "@metronforge/concept-map/layout";
import { dagreEngine } from "@metronforge/concept-map/layout/dagre";

const source = SourceMapSchema.parse(json);
const resolved = await layout(source, dagreEngine);
const report = check(source, resolved);
report.hard; // clear contact defects, overlapping boxes, broken routes and broken required constraints
report.constraints; // per-hint and lane verdicts; free hints have holds: null
report.labels.lines; // arrow labels crossed by a line
report.overlaps; // pairs of boxes that overlap, with the shared area
report.lines.shared; // pairs of arrows drawn along the same stretch of line
report.routes; // arrows that are empty, in pieces, detached or inside their own box
report.steps.steps; // step numbers on top of each other
report.crossings.count;
report.reading.share; // first scenario's arrows that point down or right
const textFit = checkNodeText(source, resolved); // optional node-label and tag check
```

Each contact is `tight` or `defect`; clear ones are not listed. Two boxes
overlap when they share more than 1/128 unit in both directions; touching
edges do not count, and each overlapping pair is one hard defect. So is each
pair of arrows that runs along one straight line further than the tolerance
(`length` in em); arrows with a common end box may share its stub, unless both
are loops on that box. Every arrow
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

`layout(source, dagreEngine, { strict: true })` runs the same check and throws an
error carrying the report when there are hard defects. Successful layout
without `strict` does not promise a drawing free of hard defects. Text is
measured with built-in font tables; pass `measureLabel` to use your own.
`check()` does not measure node text. `checkNodeText()` does, as a separate
advisory list; see [node text containment](#node-text-containment).
Check again with the actual fonts in the browser before accepting a drawing.

### Layout errors and constraint reports

`check(source, resolved)` verifies the specified geometric contract and
reports contacts, crossings and reading facts. It does not compare all semantic content
between the two maps or replace schema and reference validation. A successful
`layout()` is not proof of visual quality; inspect the drawing with real fonts
and use the report to identify remaining defects.

`check(source, resolved)` returns `constraints` verdicts with `kind`,
`strength`, `holds` and `message`. Geometric verdicts use boolean `holds`;
stated `free` hints use `holds: null` because rank exclusion is not verifiable
from the drawing. Such a verdict adds no hard defect, even when required.
A broken required lane rule adds one to
`hard`; it does not throw. This applies to hand drawings too. Direction still
uses the existing `reading` facts, not a forward-edge requirement.

`layout()` converts pipeline data to exceptions at its public boundary:
`EngineFailedError` carries `placer` and `cause`, `ResultRejectedError`
carries `placer` and `constraint` for a rejected proposed drawing, and
`UnsupportedConstraintsError` carries `placer` and `constraints`.
`LayoutDefectsError` retains its name and full `report` for strict quality
failures. `SameRankContradictionError` names the required hints and ordered
source paths of hints and lanes, and arrow ids, in the checked conflict;
`SameRankRoutingError` names the hints of the attempted placement and lists
the arrows that could not be routed. These hints are contributors to the
attempted placement, not a minimal cause of failure. Maps without stated
relations keep these two kinds; a refusal that is neither a source
contradiction nor a routing failure is a `ResultRejectedError`. Every routing failure explains that no
routable placement was found from the engine drawing; another starting drawing
may succeed. Their `data` properties have
the public types `SameRankContradictionData` and `SameRankRoutingData`.
`StatedRelationsError` reports required stated relations (`relation`,
`align`, `between`, `equalSpacing`) that were not placed. Its `data.status`
says which statement layout makes: `contradiction` carries a certificate,
checked independently, whose rows name hint paths, pins, same-rank groups and
lanes with exact weights, and proves that no exact placement on the 1/64 grid
exists; `grid` means an independently checked equality certificate rules out
every solution on the 1/64 grid. It reports the supporting source paths and
keeps that certificate internal. `branch` means the source-only model has a checked grid point, but
no placement was found from the engine's choices;
`undecided` means no grid placement was found, which proves nothing about the
map; `routing` means the boxes were placed but arrows could not be routed.
Its `data` has the public type `StatedRelationsData`.
They extend `LayoutError`, which carries `kind` and `data`.
All classes and their `is…` guards are exported by the layout entry point.
Guards check names and kinds rather than prototypes, so duplicate bundles
work. Rejection of a drawing is not proof that the map is contradictory.
