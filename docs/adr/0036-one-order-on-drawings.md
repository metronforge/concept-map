# ADR 0036: one order on drawings, one model to build and judge them

Status: proposed, for review. Not accepted. Builds on
[ADR 0031](0031-object-geometry.md) and [ADR 0035](0035-placement-mathematics.md).

## Context

Layout builds candidate drawings and then filters them. A candidate replaces
the drawing it competes with if it passes one of several tests. Each test was
added when a hole appeared, and they define "worse" differently:

| Where                                    | What "worse" means                                                                                                               |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `compareSketches` (sketch-choice.ts)     | more raw or refined hard defects or crossings (counts), less rank or within-rank order; then pin distance, bends                 |
| `safeJointSketch` (joint-safety.ts)      | a node-text defect id the fallback lacks; a required constraint broken; more crossings; a routing defect pair the fallback lacks |
| `newRoutingDefects` (routing-defects.ts) | a new pair; since #445 also an old pair more than the tolerance deeper, unless the arrow text is in the panel                    |
| `choosePresentation` (presentation.ts)   | any hard defect counted by `placementHard`                                                                                       |
| CI sketch guards (scripts/sketches)      | totals over 23 book sketches per engine and width, levels reset by hand with dated notes                                         |

The tests mix counts, pair identities and depths. Defects of the drawing a
candidate competes with are accepted by construction: "no new defect" says
nothing about the old ones. A candidate can trade one defect for another of
the same count, or keep a pair and deepen it (#201). Each such case needed
its own rule.

The second gap is between building and judging. ADR 0031 decided that
automatic layout uses occupied extents from the start. #264 did that for
nodes. Routes and node text still are not built with them, but are judged
with them. Rejection-only attempts lost quality every time, because a
rejected candidate falls back to a worse drawing:

- #270 (routes around attached elements): ELK within-rank 103 → 96, rank
  1442 → 1434, bends 516 → 614; dagre 39 em hard defects 7 → 15.
- #280 (node text in sketch candidates): ELK 39 em within-rank 99 → 97,
  bends 558 → 642; dagre hard defects 7 → 15, joint selections 15 → 8.
- #201 itself: on book map 0-1 at 39 em, within-rank 13 → 11 and bends
  40 → 62 until text shown in the panel was exempted.

## Proposed decision

1. **One measure of a drawing.** `check()` already lists every contact with
   its pair and its gap in em. Defined once next to it: the drawing's
   _severity_, which is that contact list restricted to what the reader sees
   in the chosen presentation (text in the panel is not on the map), plus
   crossings and broken required constraints. Order (rank, within-rank),
   pin distance and bends stay separate _quality_ measures.
2. **One comparison.** Drawing B is not worse than A if no pair of B is new
   or deeper than A's by more than the tolerance plus both measurement
   allowances, B has no more crossings and breaks no required constraint A
   keeps. B replaces A if it is not worse and better on quality, compared in
   the order of today's `compareSketches`. `compareSketches`,
   `safeJointSketch`, the route inspector and the presentation choice call
   this one function. The CI guards check the same comparison on totals.
3. **Build with what is judged.** A stage that creates a part of the drawing
   models every object the comparison judges that part against, as an
   obstacle or a constraint (ADR 0031, extended to routes and node text).
   Until a stage does, the comparison must not reject its candidates for
   contacts the stage cannot see; such contacts are reported, not used for
   selection.

## Options for item 2, to decide in review

- **A. Pair-wise dominance (proposed).** Strict and explainable: every
  contact keeps or improves. Risk: on dense maps no candidate dominates, so
  the fallback always wins.
- **B. One weighted sum of depths.** Always decides. Risk: weights are
  arbitrary, and a deep defect can be bought with many shallow gains.
- **C. Dominance on severity, then a lexicographic order on quality.** This
  is A plus today's quality order; it keeps the present measures and guards.

## Consequences

- #264 (rest), #270 and #280 become one plan under this record. They change
  how routes and candidates are built, so they are scheduled with the 1.0
  work, not 0.9.
- The #445 rule (deeper pairs, panel text exempt) moves into the shared
  comparison; `newRoutingDefects` becomes a thin caller.
- Guard levels follow from the comparison instead of being reset by hand.
- Cost: every caller is measured before and after the switch on the 23 book
  sketches, both engines and both widths. A loss on any map is a STOP with
  the per-map table, as today.

## Open questions

1. Is a contact at the boundary of the tolerance one pair or two (a pair
   that leaves the defect band and returns elsewhere)?
2. Should narrow drawings that do not converge (#396) be compared at all, or
   only reported?
3. Does item 3 hold for hand drawings, which keep their coordinates and are
   only diagnosed?
