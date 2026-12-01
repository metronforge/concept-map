# Where spacing first creates crossings

This follow-up locates the crossings in all six routing rejections whose
independent paths have no crossings: ELK 3-3 and dagre 1-3/4-1, each at natural
size and 39 em. It also checks all three selected controls with opposite
demands: ELK 39 em 2-6, dagre 39 em 1-2 and dagre 39 em 2-6.

| Cases                      | Independent → spaced crossings | Located at opposite-demand joins | Maximum per pair at one join |
| -------------------------- | ------------------------------ | -------------------------------- | ---------------------------- |
| ELK 3-3, both widths       | 0 → 1 each                     | 2/2                              | 1                            |
| dagre 1-3, both widths     | 0 → 2 each                     | 4/4                              | 1                            |
| dagre 4-1, both widths     | 0 → 1 each                     | 2/2                              | 1                            |
| ELK 39 em 2-6 (selected)   | 0 → 0                          | no crossings                     | 0                            |
| dagre 39 em 1-2 (selected) | 0 → 0                          | no crossings                     | 0                            |
| dagre 39 em 2-6 (selected) | 0 → 1                          | 1/1                              | 1                            |

All eight crossings in the six rejections, and the selected control's one
crossing, are on a channel track and the other arrow's adjacent branch at an
opposite-demand join. None of these nine crossings needs an explanation based
on independent paths crossing in the channel interior. This is the join
crossing allowed by the task's ordering policy. The unchanged drawing safety
comparison still rejects an increase over the engine fallback; permitted join
geometry does not exempt a proposal from that comparison.

The selected dagre 39 em 2-6 is a useful counterexample: its reserved fallback
already has one crossing, so its proposal preserves the crossing count and
wins on hard contacts and rank order. Its join crossing is not evidence that
ordering failed. Conversely, opposite demands alone do not force a new counted
crossing: the other two selected controls have none. ELK 39 em 2-6 has two
terminal runs on the same supporting line, and neither moves off that line.
Dagre 39 em 1-2 separates its two vertical tracks, but both arrows turn on
the same horizontal line at each join. Their branches overlap there rather
than passing through each other; the crossing checker excludes that contact.

These findings explain six of the 30 route rejections (three distinct maps),
but provide no rule for removing a forbidden channel crossing. No routing
change follows from this subset. The [remaining-crossing audit](../crossings/README.md) now locates the
intersections in the other 16 spacing-increased routing rejections, which
also cross before spacing. Intermediate lane traversal remains uncounted;
endpoint lane changes are still only a proxy in the original catalogue.

## Reports and reproduction

`summary.json` holds one row per case. Each `<engine>/<width>/<map>.json`
holds opposite demands, spaced track coordinates, the relevant complete paths
before and after spacing, and a witness for each counted intersection. Segment
indices are zero-based and follow arrow direction. `join` is low/high along
the channel axis, independent of arrow direction. `originalJoin` is the
unspaced overlap boundary; coupled bends can shift its coordinate during
spacing. Each witness names the actual spaced branch and track segments, so
its location does not depend on a distance threshold around the old join.

The script checks that spacing preserves segment count, axis and direction;
that each intersection lies on both witness segments; that the branch is
adjacent to a shared run ending at the original overlap boundary; and that
the pair has reversed demands at the two overlap ends. Counts are compared
with the original catalogue. The routing replay also asserts equality with
production joint routing. These are diagnostic checks and do not change
`check()` or its thresholds. Unmatched intersections remain `unresolved`;
this run has zero. A crossing with several witnesses counts once.

Reproduce from the repository root with the pinned engines:

```sh
npm run build
node scripts/sketches/trace-joins.mjs /tmp/sketch-joins
diff -r docs/evidence/sketches/patterns/joins/elk /tmp/sketch-joins/elk
diff -r docs/evidence/sketches/patterns/joins/dagre /tmp/sketch-joins/dagre
diff docs/evidence/sketches/patterns/joins/summary.json /tmp/sketch-joins/summary.json
```

Run this trace, sketch scorers and `npm run verify` sequentially. Existing
catalogue and selection reports are unchanged. All new reports remain below
500 lines. No drawing behavior changes, so no browser pictures are needed.
