# Crossings in the remaining spacing-increased rejections

This audit completes the join-location investigation for the 22 routing
rejections where spacing increases crossings. The [first audit](../joins/README.md)
covers six cases with no independent-path crossings. These 16 cases already
cross before spacing: eight map/engine combinations, each at natural size and
39 em. The original catalogue and routing policy are unchanged.

| Engine and maps, each at both widths | Cases | Independent → spaced | Retained | New at opposite-demand joins | Unresolved new |
| ------------------------------------ | ----- | -------------------- | -------- | ---------------------------- | -------------- |
| ELK 0-1, 2-1, 2-3, 4-1, 4-4          | 10    | 26 → 38              | 26       | 12                           | 0              |
| dagre 0-1, 4-4, 4-6                  | 6     | 18 → 36              | 18       | 18                           | 0              |
| Total                                | 16    | 44 → 74              | 44       | 30                           | 0              |

All 44 independent-path intersections survive on the same indexed segment
pairs after spacing, sometimes at a shifted coordinate. Every one of the 30
new intersections has a local opposite-demand join witness, with at most one
crossing per arrow pair at a join. None is an unexplained new channel-interior
crossing. Together with the first audit's eight new intersections, all 38
added crossings across the 22 spacing-increased route rejections have this
permitted geometry. This is a corpus finding, not a proof for arbitrary maps.

Dagre 0-1 is the largest increase: at each width its two independent-path
crossings survive and six join crossings appear. Three of the new crossings
involve the same vertical channel, but different arrow pairs. Counting only
per channel would confuse several permitted pair/join crossings with a
repeated crossing of one pair. Each local witness names the track and the
adjacent branch that actually intersect, including branches moved by coupled
bends.

## Pattern and limits

The simple local rule is: a new crossing in these rejected drawings occurs
where spacing separates shared tracks with reversed endpoint demands. It
explains 22 of 30 routing rejections' spacing increases (11 distinct
map/engine combinations, both widths), with zero exceptions in that subset.
The other eight routing rejections do not gain crossings during spacing;
the rule does not explain their pre-existing crossings. Successful controls
in the first audit remain essential: opposite demands can have zero crossings,
and dagre 39 em 2-6 selects a proposal with one allowed join crossing.

Allowed join geometry does not override the proposal safety comparison with
the reserved engine fallback. These results justify no ordering repair or
safety exemption. Investigate the independent paths and the local placement
around their crossings next, starting with the eight route rejections whose
crossing counts do not increase during spacing. Intermediate lane traversal
and the later comparison losses remain unaudited. No production code changes
follow from this finding.

## Reports and reproduction

`summary.json` has one row per case. Each `<engine>/<width>/<map>.md` contains
all crossing coordinates, zero-based segment indices, before-intersections
on the same segment pairs, local join witnesses, complete paths for involved
arrows, and channel widths in ticks. The first report in the old catalogue
still holds box movement, endpoint degrees, labels and return-arrow fields.

A retained crossing needs a counted before-intersection on both of the same
indexed segments. A new join crossing needs the existing join auditor's local
witness; opposite demands elsewhere are insufficient. Unmatched new
intersections remain unresolved. The replay asserts equality with production
routing and checks counts against the catalogue. Segment count, axis and
direction must survive spacing. These diagnostic checks do not alter the
crossing checker, its bands or proposal acceptance.

Run sequentially from the repository root with the pinned engines:

```sh
npm run build
node scripts/sketches/trace-joins.mjs /tmp/sketch-crossings remaining
diff -r docs/evidence/sketches/patterns/crossings/elk /tmp/sketch-crossings/elk
diff -r docs/evidence/sketches/patterns/crossings/dagre /tmp/sketch-crossings/dagre
diff docs/evidence/sketches/patterns/crossings/summary.json /tmp/sketch-crossings/summary.json
```

Omit `remaining` to reproduce the original nine-case join audit. Its output
remains unchanged. Run scorers and `npm run verify` separately from the trace.
All reports stay below 500 lines. No drawing behavior changes, so browser
specs and pictures are unnecessary for this iteration.
