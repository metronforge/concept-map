# Layout for format 3

Install `@dagrejs/dagre@^3.1.3` (recommended) or `elkjs@^0.12.1` for `elkEngine` from
`@metronforge/concept-map/layout/elk`. Neither root nor player loads an engine. Await layout
before rendering or set `layout="dagre"`, `layout="elk"` or `element.layout` on the
[element](INTEGRATION.md) for source maps ([ADR 0024](adr/0024-lazy-element-layout.md)).

```ts
import { SourceMapSchema } from "@metronforge/concept-map";
import { layout, check, layoutNarrow } from "@metronforge/concept-map/layout";
import { dagreEngine } from "@metronforge/concept-map/layout/dagre";

const source = SourceMapSchema.parse(json);
const resolved = await layout(source, dagreEngine);
```

## Size of a map

We test drawings with up to **60 boxes and 70 arrows at natural width**.
Above either count, `concept-map check map.json` and `concept-map check --drawing file.cmp`
warn and continue. Larger maps can be slow or hard to read.

The table shows hard defects for dagre / ELK on sample maps without pins.

| Shape                    | Boxes | Arrows | Natural width |      39 em |
| ------------------------ | ----: | -----: | ------------: | ---------: |
| Tree                     |    15 |     14 |         0 / 0 |      0 / 0 |
| Tree                     |    30 |     29 |         0 / 0 |   109 / 55 |
| Tree                     |    60 |     59 |         0 / 0 | 1003 / 918 |
| Chain with return arrows |    60 |     70 |         0 / 0 |      0 / 0 |

For a narrow column, use `"direction": "down"` (the default), put fewer branches
side by side or [show arrow labels in the panel](#arrow-labels-in-the-panel).
If the drawing is still crowded, split it into smaller stories.

## Validation boundary

`layout` parses and checks references before measurement or placement. It preserves complete hand geometry, rejects partial geometry and leaves input untouched.
`validateReferences(map)` checks node, lane, edge, scenario, step, definition and code IDs after parsing. Errors give the path and ID.
Scenario IDs are unique, and step IDs are unique within a scenario. Concept links use their explicit scenario, then `conceptScenario`, then the first scenario.

## Layout options

- `intent` defaults to true. False removes only derived order, main path and free-edge
  preferences on both passes. Direction, lanes and stated hints remain.
- `onUnsupportedHints` receives dropped hints with reasons and available conflicts.
  When a drawing defect blocks a preference, `defects` can list the kind of each
  defect and its `objects` (drawing-report IDs such as `node:counter` and `line:pay`), including when the final screen refuses a hint.
- `strict` defaults to false. True runs the [drawing check](#check-a-drawing) with the
  supplied measurer adjusted for final scale and throws on hard defects.
- `signal` is optional. Both layout functions check `signal.aborted` between attempts
  (`AbortError`). A call permits 1,000 placement solves or channel routings across draws and
  retries. Optional searches for right-angled arrows and ways around boxes have 1,000 each per drawing.
  The synchronous ordering search skips a component if it exhausts 1,000,000 steps across its strict and relaxed searches.
- `measureLabel` and `widthEm` control measurement and scaling below.

### Layout for a known width

`widthEm` is available width divided by on-page arrow text size (e.g. 360 px / 16 px = 22.5), finite and positive.

```ts
const proposal = await layout(source, dagreEngine, { widthEm: 22.5 });
const narrow = await layoutNarrow(source, dagreEngine, 22.5, { signal });
```

Omit `widthEm` for natural size. A fitting drawing or hand geometry stays as is. Otherwise
the first draw determines text reservations for the second. Hint stages may call the engine
again. Refine labels and numbers at the returned scale, and check with real fonts.

`layoutNarrow` takes only `signal`. Label size is viewBox width / widthEm. Return natural at ≤10.5.
Otherwise resize up to six times with font tables, yielding between draws. Return `undefined` above
1.5 times the starting size or without convergence (relative change below 2%).

With `narrowLayout` (automatic for built-in engines on source maps), overflow beyond 1 px or
placement defects trigger a retry. Prefer clean fitting wide, clean narrow, then narrow with
panel labels. Overflow alone keeps wide labels visible if the retry fails ([ADR 0043](adr/0043-placement-routing-and-geometry.md)).

### Right-angled arrows

Set `layout.routing: "right-angled"` to route after placement with boxes fixed and check at display size.
If no route wins, keep the ordinary drawing. `check().lines.slanted` does not affect `hard`.
Shared stretches count when comparing routes ([ADR 0040](adr/0040-right-angled-arrows.md)).
Automatic layouts reroute lines through unrelated boxes only when hard defects fall and none are added.

## Measurement

`layout` and `check` accept a `measureLabel` function or `Measurer` with `name` and
`measure(text, style)`. For plain text, `fontTableMeasurer` uses DejaVu Sans advances
(ASCII, printable Latin-1, Latin Extended-A, Greek/Coptic, Cyrillic, General Punctuation),
a fixed mono advance and a one-em fallback. See the table for attribution. Fonts can change geometry.

```ts
import { createDomMeasurer } from "@metronforge/concept-map/layout/browser";

await host.ownerDocument.fonts.ready;
const map = await layout(source, dagreEngine, {
  measureLabel: createDomMeasurer(host),
});
```

Use a connected, visible host with the intended `--cmap-font-sans` and `--cmap-font-mono`. The adapter returns a function and removes temporary elements.

### Node text containment

For every nonempty base or scenario label and tag, `checkNodeText(source, resolved, measure?)`
reports any overflow, even within allowance. Findings give `node`, `scenario` (null for base),
`kind`, `text`, `measurement`, `uncertainty` and per-side `overflow` in text em. Estimates
use font tables, SVG anchors, CSS floors, collapsed whitespace and tag spacing. Host styles
and fitting may differ. Ignore saved metrics and engine claims. Arrow contacts use `measureLabel`.

```ts
import { checkNodeText } from "@metronforge/concept-map/layout";
import { createNodeTextMeasurer } from "@metronforge/concept-map/layout/browser";

const measure = await createNodeTextMeasurer(player.root, player.map);
const findings = checkNodeText(player.map, player.map, measure);
```

`measure({node, scenario, kind, text})` returns a `TextMeasurement` (alias `NodeTextMeasurement`)
with `{box: [x,y,w,h], fontSize, measurement, uncertainty}` in SVG units. `measured` means
fitted real fonts. Zero uncertainty means no allowance. The browser adapter waits for fonts,
uses invisible styled SVG clones including tag fitting without navigating, and removes clones
even on failure. Use on a connected visible player and recreate after font, style, width or map changes.

[Occupied extents](adr/0043-placement-routing-and-geometry.md) combine rectangles, attachments and all supplied
variants. They are `measured` if all variants are measured, `estimated` otherwise. With no bounds,
text is `unmeasured`, assumed to fit, and no tables load. Automatic sizing reserves tags and
scenario labels. Initial and joint sketch annotations and refinement use the sizing measurer,
including ink offsets and ascents at server anchors. Recompute at the returned scale. Include
ink in the viewport before translation, keeping required pins fixed.

Joint sketch checks compare raw and refined bounds at the drawing width against fallback.
Reject new clipping and new hard label or number contacts with occupied extents. Existing
issues may remain or improve. These guards leave viewport and public `hard` unchanged and
give no containment guarantee for arbitrary fonts.

### Lane and frame headings

`checkHeadings(source, resolved, measure?)` lists own-box clipping and contacts with other
headings, node boxes, arrow paths or labels, and step numbers. Members inside a background
and text on its own border are allowed. Each `heading` has per-side `overflow` or an `other`
object and `overlap` in em (zero for touch). CSS estimates can miss touches. Pass a
`measure({kind, id, text})` returning `TextMeasurement`, e.g. `await createHeadingMeasurer(player.root)`
from `./layout/browser` after fonts load. Both text checks are advisory, separate from
`check`, `LayoutReport`, `hard` and strict layout.

### Refinement after fonts load

```ts
import { refine, nodeTextBounds } from "@metronforge/concept-map/layout";
import { domMeasurer } from "@metronforge/concept-map/layout/browser";

const measurer = domMeasurer(player.root);
const drawn = refine(player.map, measurer, nodeTextBounds(player.map, measure));
const report = check(source, drawn, { measureLabel: measurer });
```

`domMeasurer` reads arrow font and wrapping, with host font variables as fallback. The DOM sizes
SVG and wraps and fits text. The core places annotations. Refresh bounds on font loads and
container or drawing changes. `player.map` retains all labels.

`NodeTextMeasurer` optionally returns readonly positioned measurements per node at current size
and fonts. `nodeTextBounds` includes all nonempty base and scenario labels and tags with origin
and allowance. Without it refinement assumes text fits and loads no tables.

`refine` returns a new map with unchanged boxes, lanes, frames, paths and viewBox. Keep clear
anchors and use [saved measurements](FORMAT.md#text-measurements) to preserve label centres
across fonts. Blocked numbers slide along their own arrow seeking 3 units of clearance, then
trying without margin. Moved labels must clear boxes by the normal check margin. Without a
suitable position keep the annotation and report contacts ([ADR
0026](adr/0026-authored-annotations.md)).

### Arrow labels in the panel

`labelsInPanel(drawn, report)` detects hard arrow-label contacts with lines, boxes, labels or
numbers. Tight or unrelated contacts alone do not trigger it. Recheck on font changes and
resize. Return to clear wide geometry only after gaining at least 1 em of drawn arrow text since switching.

```ts
const frame = derive(drawn, state, {
  labelsInPanel: labelsInPanel(drawn, report),
});
const svg = renderSvg(drawn, { frame });
const panel = renderPanelParts(drawn, frame);
```

`frame.panel.arrowLabels` lists `{step, text}` in authored order for the current step or
grouped under each whole-map step title. Repeat reused labels, omit empty ones and escape
inline formatting as for explanations. Hide SVG labels from view and accessibility but keep
them measurable. Updating label rows preserves focus, playback and log. To check panel
geometry omit edge `label` fields from a drawing copy and retain the originals for panel rendering.

## Port contract

`LayoutEngine.layout(LayoutGraph)` returns a promise of `LayoutResult`. Supply measured nodes,
directed edges with optional measured labels and lanes in declaration order. Return positive
node and lane boxes, edge polylines and optional label centres. Use finite coordinates and
complete, exact IDs. Nodes must fit their measurements and assigned lanes. Ordered disjoint
lanes run top to bottom (`direction: "down"`, default) or left to right (`"right"`).
Unassigned nodes follow. Empty lanes reserve space through internal anchors. Layout verifies
lanes from source even without strict mode. Direction guides cycles without imposing order.
Layout derives frames, annotations and viewport.

ELK routes orthogonally in layered partitions. Dagre stacks lanes and reroutes between them.
Both try loops on all four sides with measured labels and 12 units of clearance from boxes and
other loops. If any fails, keep all engine loops, which may exceed node size.

[ADR 0043](adr/0043-placement-routing-and-geometry.md) defines the shared measured problem. Custom engines
use the same obligations and gap policy. Internally a strength covers both derived and stated
constraints unless specified per origin. For example `free: { stated: "required" }` supports
only stated exclusion. Missing origins inherit nothing. Both built-ins declare `free: {}`.

First-scenario preferences guide cycle breaking by node order (dagre insertion order). Both
reverse returns for ranking and restore travel direction. Returns still influence ranks. Dagre
excludes loops and weights main-path arrows higher, including returns. ELK prioritises forward
direction and main-path straightness. Lane requirements take precedence.

For stated `free`, place again without those arrows, route around placed boxes and apply
same-rank groups. Accept only if raw and refined checks find no new hard defects. Otherwise
report unsupported preferences or fail requirements.

### Alignment and pins

After engine placement, load the shared stage for `sameRank`, required pins or stated
relations. Use measured sizes even if proposed boxes are larger. Seek positions close to the
engine drawing, penalising moves of unnamed boxes more heavily. Rank and cross-axis minimum
gaps are 64 and 32 drawing units. Lane containment and order take priority. See [hint
support](FORMAT.md#layout-hints).

Route moved boxes through channels first, then check stretched engine routes. On failure after
placing requirements, try separating a corridor box from an endpoint on a chosen side and
axis. Try single changes before pairs within a fixed retry bound. Failure from this start does
not prove infeasibility.

Synthesis uses exact 1/64-unit ticks. Drawn `sameRank` leading-edge spread must be ≤1/128
unit. Preferred sketch ranks use the same pairwise tolerance, rounded pin ticks for membership
and cross-axis sketch order within ranks.

### Sketches with preferred pins

Both engines seed shared sketch placement. ELK also uses interactive layering and node
placement. Equal rank ticks suggest a row or column. Order and pin distance guide placement.
Use required pins for exact centres.

Compare the final width-aware drawing with one certified two-axis proposal. A safe repair
meeting all requirements wins even with extra bends or lost order. Otherwise preserve kept preferences,
the natural bend ceiling, and raw and refined hard and crossing counts and order within and across ranks.
Improve a count or break a tie with lower pin distance or fewer bends. Exact ties keep the existing drawing.
See [measurements](evidence/sketches/README.md) and [ADR 0043](adr/0043-placement-routing-and-geometry.md).

For pin rank or order conflicts with arrows or lanes, `onUnsupportedHints` gives `reason: "contradiction"`
and a checked cycle in `conflicts`. `check` independently gives centre distance and `holds: false` for missed
ranks or order. Dropped preferences may still hold in the drawing.

### Stated relations

`relation`, `align`, `between` and `equalSpacing` use exact per-axis rows on demand with
either engine, alongside pins, lanes and accepted rank groups. See the
[example](../examples/relations/README.md). Required rows come first. Take preferences in
source order, accepting each on all its axes or dropping it whole. Report `contradiction` with
checked source paths in `conflicts` or `undecided`. A preference conflict alone never proves
source contradiction.

For automatic maps with stated relations, round engine positions to nearest tick (ties toward
positive infinity, even for negatives), dimensions up. Positions change by at most 1/128 unit
before solving, sizes grow by less than 1/64 so measured text fits. Use the same sizes and
held positions for solving and drawing, even for unaffected boxes. Solving can move boxes
further. A common translation may fit the viewBox unless required centres prevent it. An
implied off-grid leading edge at a required pin gives `undecided`. Hand geometry and other
automatic maps skip this normalisation.

Keep engine coordinates and order where boxes overlap across an axis as far as possible.
Release conflicting anchors prioritising hinted boxes. Try bounded nearby offsets, keeping the
first checked feasible choice. Axis order, conditional separations, bounded row elimination
and grid search can miss solutions. No guarantee of nearest placement, fewest moves, minimum
area or uniqueness. Fixed coordinates require equal finite bounds ([ADR
0043](adr/0043-placement-routing-and-geometry.md)).

Retain free arrows, required sides and exact pins on rerouting. Stages check the hints they
apply. After placement verify sides and centres independently, including isolated pins. Reject
new hard arrow, label or number contacts by identity against pre-placement geometry. Check
stretched routes if channels fail. Drop accepted preferences in reverse source order for
routing, at most one retry each. Keep the first routable set, possibly required-only. Preserve
prior diagnostics. Report each routing drop as `unsupported` with conflicting arrow IDs and
“arrows could not be routed”. Drops need not be minimal.

### Lane boundaries

Source rows require earlier members to end before later members start (gap ≥0). Preferences
and engine padding are conditional. Intervening empty lanes add zero source minimum
(`emptyLaneExtent: 0`). Initially reserve 32 rank units each or engine padding if larger. Rows
name the last intervening empty lane. Release padding when necessary, retaining non-overlap.
Check the drawing separately.

Split overlapping padding halfway between adjacent member edges. Centre interior empty lanes
in that space, each 32 units or an equal share if less. Trim adjacent padding to clear them.
Exterior empty lanes retain engine extents (minimum 32) and positions unless forced outward.
Preserve outer member padding and leave unassigned nodes alone. Conditional failure on
feasible requirements is local.

### Certificates

The version is `model: "concept-map/stated-relations/grid-1-64/v3"`. Changing fields or proof
rules requires a new model string. Readers may rely on `model`, `axis`, `rows[].path` and
`rows[].weight`. The internal checker rejects unknown models and fields. Malformed claims
return false without throwing.

Check dimensions rounded up to ticks, row strength, origin, axis and tier, and detached
required hints, pins, rank groups, lane order and membership, direction and default gaps
before the exact weighted sum. Policy covers grid, rounding, exact centre pins, leading-edge
rank alignment, doubled centres and zero lane gap. Rows must be distinct, known and on the
declared x or y axis. Use canonical integer numerators and positive denominators (no `1/00`,
`01/1` or `-0/1`). Source proofs exclude engine coordinates, margins, preferences and search
budgets. Changing those cannot invalidate a source proof. Recheck after source model or
measurement changes.

### Check a drawing

```ts
const options = { textSize: 10.5, margin: 0.25, tolerance: 0.1 };
const result = check(source, resolved, options);
const problems = describeDefects(result);
```

Use a parsed source or resolved map first and a layout result or
`ResolvedMapSchema.parse(json)` second. For hand drawings pass the parsed map twice. Missing
defaults detected in the first argument give `LayoutError` (`unparsed-source`) with path and
schema. Check geometry independently of schema and reference validation. Node and edge IDs and
endpoints must agree. Other semantics can differ. Even zero `hard` cannot
guarantee quality. Inspect with real fonts. A tolerant midpoint can pass half a tick off even
with no exact grid solution.

Defaults above are in map units for positive arrow `textSize` and em of that size for
nonnegative clear margin and tolerated overlap. Nonfinite or invalid thresholds and overflow
throw `RangeError`. Coordinates and extents including path points, curves, arcs, relative
moves, boxes, labels, numbers and viewport must stay within ±10⁹ map units. Outside this
domain or for nonfinite derived values expect `RangeError` naming the object.

Contacts record nominal `gap` (negative for overlap) and nonzero `uncertainty` in em. Sum text
boundary displacement allowances (Euclidean map units, DOM 1/64 em, tables and legacy
functions zero). Remeasure independently. Only intervals wholly at or above margin are `clear`
(omitted). Only overlap beyond tolerance throughout is `defect`. Otherwise report `tight`.
Number comparisons against numbers and boxes are exact. Check curves and arcs as chords within
1/1024 unit, subtracting that bound from gaps. Unstroked paths add no segments.

Each of these contributes one to `hard`:

- Each defect in `labels` against labels, lines or boxes, `steps` against labels, boxes or
  steps, and `lines.boxes`. Include ghosts. Compare and separate numbers only if visible
  together (`when.scenario` and in step mode `when.step`).
- Each `overlaps` pair sharing more than 1/128 unit on both axes. Touching is fine.
- Each `lines.shared` pair beyond tolerance (`length` in em), except a common endpoint stub
  unless both arrows loop there.
- Each broken `routes` entry. Require a continuous boundary-to-boundary line. `empty` means no
  positive segment (still rendered), `disconnected` a displaced subpath start, `detached` an
  end more than 0.4 em outside, `penetrates` entry into its own box beyond tolerance.
  Following the boundary is allowed. Judge a loop once against its box.
- Each `viewport` object crossing any boundary. Check node, frame and lane boxes, measured
  arrow labels, route polylines and full step and repeat circles. Allow touching. Honour
  four-value origins and renderer lane width defaults without translation.
- Each broken required constraint including lane rules. `constraints` gives `kind`,
  `strength`, `message` and boolean `holds`. For stated `free` use null even when required
  (rank exclusion cannot be verified visually). No penalty for missed preferences.

Visit numbers run left from the top right, inset 2, callouts right from the top left, inset 4,
spaced 20 units at size 10.5 and scaled proportionally. Ignore intended own-node contact.
Check other boxes, labels and simultaneous numbers including callouts. Report left overflow as
`node-row-end:<node>`. Placement discounts visit contacts against boxes and numbers and shared
segments. They remain in the public report.

`crossings` gives count and pairs. `text` gives width and height in em. `backgroundArrows` lists scenario,
step and edge IDs when neither endpoint is current in a step with current nodes. It never fails strict layout.

`reading` counts each non-loop arrow and direction once in the first scenario's flow (or step edges
if flow supplies none). `edges`, `forward` and `share` include returns. `nonReturn` excludes stated or
derived free arrows even for hand drawings or disabled intent. `returns` gives non-loop `edges`,
`backward` (centre displacement against direction beyond tolerance), `share` and `selfLoops`.
Add loops for total returns. Shares round to three decimals, or null for empty denominators.
Reading and crossings add no hard defects.

### Layout errors and constraint reports

`./layout` exports `LayoutError` with `kind` and `data`, the subclasses below and `is…` guards based on names and kinds across package copies.

- `LayoutBudgetError` (`layout-budget`): attempt limit, feasibility undecided.
- `EngineFailedError` (`engine-failed`): placer and cause.
- `ResultRejectedError` (`result-rejected`): placer and constraint, including refusals outside
  contradiction and routing for maps without stated relations.
- `UnsupportedConstraintsError` (`unsupported-constraints`): placer and unsupported requirements before placement.
- `LayoutDefectsError` (`layout-defects`): full strict `report`.
- `SameRankContradictionError` (`same-rank-contradiction`): required hints, ordered hint and
  lane paths and arrow IDs in a checked conflict (`SameRankContradictionData`).
- `SameRankRoutingError` (`same-rank-routing`): attempted hints and unroutable arrows
  (`SameRankRoutingData`). Contributors need not be a minimal cause.
- `StatedRelationsError` (`stated-relations`): `StatedRelationsData.status` for unplaced
  required relations. `contradiction` carries an independently checked weighted source
  certificate ruling out exact placement. `grid` gives supporting paths for a checked equality
  exclusion on the grid (certificate internal). `branch` means a checked source grid point but
  no placement from engine choices. `undecided` means none found, proving nothing. `routing`
  means boxes placed but unroutable. Another starting drawing may route successfully.
