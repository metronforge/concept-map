# Intermediate lane traversal across cases and controls

This audit adds path-level lane features to all 92 catalogue rows, including
all 31 selected controls. It complements endpoint lane changes in the
[original catalogue](../catalogue.md); those count only different endpoint
lane identifiers. No production placement, route, checker or selection changes.

## Definition

A path visits an intermediate lane when a positive-length part of one of
its orthogonal segments lies strictly inside that lane's finite rectangle,
and neither endpoint box is assigned to that lane. Boundary runs and corner
contacts do not count. A lane visit is counted once per arrow/lane pair,
even when several segments enter it or the path re-enters it. An arrow with
three intermediate lanes therefore counts as one arrow and three visits.
This measures interior traversal, not the number of boundary crossings and
not whether a path passes completely through the lane.

Lane rectangles come from the joint routing result, in the same coordinate
system as its paths. The result preserves the natural engine's lane boxes;
label reservation translates lanes and paths together. The diagnostic uses
the finite rectangles, not infinite strips across the page. Endpoint lanes
are excluded even if a route exits and re-enters them; that would need a
separate detour feature.

`crossingPairsWithTraversal` counts distinct intersecting arrow pairs for
which at least one complete spaced path visits an intermediate lane. It
does not claim the intersection itself is in that lane. Segment indices
are zero-based. The unspaced and spaced columns are measured separately.

## Counts and candidate pattern

| Engine / width | Rejections with traversal | Later losses with traversal | Selected controls with traversal | Arrows / lane visits |
| -------------- | ------------------------- | --------------------------- | -------------------------------- | -------------------- |
| ELK natural    | 4/8                       | 3/13                        | 0/2                              | 7 / 9                |
| ELK 39 em      | 4/8                       | 0/2                         | 3/13                             | 7 / 9                |
| dagre natural  | 2/7                       | 3/15                        | 1/1                              | 6 / 8                |
| dagre 39 em    | 2/7                       | 1/1                         | 3/15                             | 6 / 8                |
| Total          | 12/30                     | 7/31                        | 7/31                             | 26 / 34              |

Each of the 26 affected cases has one traversing arrow. No case changes its
intermediate lane set or arrow/lane count during spacing. There are 28
intersecting arrow pairs involving a traversing path; that association alone
does not locate their intersection inside an intermediate lane.

The simplest candidate is that entering non-endpoint lanes accompanies route
rejection. It covers ELK 0-1, 2-3, 3-3 and 4-1 and dagre 0-1 and 4-1, each
at both widths: 12 cases, but only six distinct map/engine combinations.
It misses the other 18 route rejections, including all eight cases in the
[independent-path audit](../independent/README.md). It cannot explain their
retained intersections.

Seven selected controls refute traversal as a sufficient rejection rule:
ELK 39 em 2-2, 2-4 and 2-6; dagre natural 2-4; and dagre 39 em 2-3, 2-4
and 2-6. Map 2-4's return arrow visits three intermediate lanes at both
widths with both engines, yet three of those four cases select the joint
drawing. Visits can also be same-endpoint-lane detours: ELK 3-3's
`releaseOne` enters the `fixture` lane although both boxes belong to `server`.
The feature is broader than an endpoint lane change and narrower than every
possible lane detour.

No routing correction follows from this feature. It groups enough cases for
investigation, but its successful controls and missing cases prevent a
safe acceptance rule. The final investigation should compare local
independent-path choices and later comparison losses, preserving these
controls and the existing safety guards.

## Reports and reproduction

Each `<engine>/<width>.md` is one 23-map report with exact lane rectangles,
endpoint lane identifiers and the segment indices inside each intermediate
lane. Each adjacent JSON file holds one summary row per map with arrow and
distinct arrow/lane counts before and after spacing. These supplement the
original detailed path reports; they do not replace or regenerate them.

Run sequentially with the pinned engines:

```sh
npm run build
node scripts/sketches/trace-lanes.mjs /tmp/sketch-lanes
diff -r docs/evidence/sketches/patterns/lanes/elk /tmp/sketch-lanes/elk
diff -r docs/evidence/sketches/patterns/lanes/dagre /tmp/sketch-lanes/dagre
```

The trace checks strict interior semantics, reversal, boundary/corner contact,
repeated visits and endpoint-lane exclusion. It replays the production router
with an equality assertion, and checks each crossing count against the
original catalogue. All files stay below 500 lines. Run scorers and
`npm run verify` separately. No runtime drawing changes require pictures
or browser specs in this iteration.
