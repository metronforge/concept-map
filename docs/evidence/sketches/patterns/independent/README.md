# Route rejections without a spacing increase

These eight cases complete the local crossing audit of all 30 routing
rejections. The other 22 are covered by the [first join audit](../joins/README.md)
and [spacing-increase audit](../crossings/README.md). Each row below includes
both natural size and 39 em.

| Engine and map | Cases | Independent → spaced | Retained | New |
| -------------- | ----- | -------------------- | -------- | --- |
| ELK 3-1        | 2     | 4 → 4                | 4        | 0   |
| ELK 4-2        | 2     | 4 → 4                | 4        | 0   |
| dagre 3-1      | 2     | 4 → 4                | 4        | 0   |
| dagre 5-2      | 2     | 2 → 2                | 2        | 0   |
| Total          | 8     | 14 → 14              | 14       | 0   |

Every intersection survives on the same indexed segments at the same
coordinate. The complete paths of each crossing pair are identical before
and after spacing. Six cases have no shared channel at all. The two dagre
5-2 cases share a source-side run between `toBlob` and `toList`; the crossing
is downstream between `toBlob` and `patchIds`. No pair in these eight cases
has opposite endpoint demands.

## Local patterns and limits

Map 3-1 contributes four cases across engines and widths. The path from
`continue` to `network` intersects both `C` to `response` and `D` to `failed`.
These six boxes are distinct. This is a repeated local interaction between
independent paths, without a shared channel to order. It explains eight of
the 14 intersections in this subset, but neither ELK 4-2 nor dagre 5-2.

ELK 4-2 is a separate exception: `pt` and return arrow `todoPage` connect the
same boxes in opposite directions and intersect twice. Dagre 5-2 has a
single intersection between `toBlob` and `patchIds`, which have disjoint
endpoints. A return-arrow rule would miss the six 3-1/5-2 cases; a
disjoint-endpoint rule would miss the two 4-2 cases.

Together with the previous audits, the rejected drawings contain 58
retained independent-path intersections and 38 added opposite-demand join
intersections. All added intersections are located at permitted joins;
there are no unresolved new intersections. These totals describe joint
routes before label reservation, not the selected drawings' crossing score.

The repeated 3-1 interaction clears the three-case minimum for further
investigation, but it supplies no safe routing correction by itself. The
earlier single-pass avoidance experiment lost selected narrow drawings and
within-rank agreement. It must not be repeated as a general policy. Compare
local path choices against selected controls before proposing a change.
The [lane audit](../lanes/README.md) supplies a separate feature across all
92 cases. No production routing or acceptance rule changes here.

## Reports and reproduction

`summary.json` records all eight cases. Each `<engine>/<width>/<map>.md`
contains crossing coordinates, segment indices, before points on those
segments, complete paths and shared channels. The auditor replays production
routing, checks counts against the original catalogue, and checks that
spacing preserves segment topology. Existing recorded reports stay unchanged.

Run sequentially from the repository root:

```sh
npm run build
node scripts/sketches/trace-joins.mjs /tmp/sketch-independent independent
diff -r docs/evidence/sketches/patterns/independent/elk /tmp/sketch-independent/elk
diff -r docs/evidence/sketches/patterns/independent/dagre /tmp/sketch-independent/dagre
diff docs/evidence/sketches/patterns/independent/summary.json /tmp/sketch-independent/summary.json
```

Omit the scope to reproduce the original nine join cases; use `remaining`
for the 16 spacing-increased cases. Run scorers and verification separately.
All reports have fewer than 500 lines. Only diagnostics and evidence change,
so no browser specs or pictures are needed in this iteration.
