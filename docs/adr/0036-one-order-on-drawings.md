# ADR 0036: one order on drawings, one model to build and judge them

Status: accepted by the author on 20 Dec 2026, after two reviews; exemption c added on 21 Dec. Builds on [ADR 0029](0029-preferred-sketch-placement.md),
[ADR 0031](0031-object-geometry.md) and [ADR 0035](0035-placement-mathematics.md).

## Context

Layout builds candidate drawings in several decisions in a row, and each
decision has its own test of "worse":

| Where                        | Reference                                | What "worse" means                                                                                                                                                                  |
| ---------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| route inspector              | engine drawing                           | a new or deeper routing defect; required geometry absolute; overlaps of two boxes held by required pins ignored; no check of crossings or node text; conflict ids feed `place-free` |
| `safeSketch`, `chooseDetour` | placed drawing                           | a new routing defect                                                                                                                                                                |
| `choosePlacement`            | engine drawing and running best          | an unsafe route; bends above min(original, best + 4) for an order gain                                                                                                              |
| `safeJointSketch`            | engine drawing (`fallback`)              | a new node-text defect id or `node-text:` viewport id; a required constraint broken; more crossings; a new or deeper routing pair, raw and refined (#445)                           |
| `newRoutingDefects`          | as its caller                            | a new pair; an old pair deeper than tolerance plus both allowances, unless the candidate has any arrow-text defect and the pair has a label side; visit numbers left out            |
| `compareSketches`            | drawing layout would return (`existing`) | more raw or refined hard or crossings; less within-rank or rank; on a tie, lower pin distance **or** fewer bends                                                                    |
| `selectSketch`               | `existing`                               | after ranking: bend limit, kept-preference veto, certificate                                                                                                                        |
| ADR 0035 publishing          | engine drawing                           | added bends or crossings                                                                                                                                                            |
| presentation                 | wide drawing                             | `choosePresentation`: any `placementHard` defect, one-em return; `chooseLabelPresentation` (hand drawings, no narrow candidate): arrow-text defects only                            |
| CI sketch guards             | levels set by hand                       | totals over 23 book maps per engine and width; `check().hard` minus shared segments, visit numbers included; ELK thresholds coded in `score.mjs`                                    |

Three faults follow. Every new way to get worse needs one more rule (#201).
Candidates are judged on geometry the step that built them did not model
(ADR 0031 items left open in #270 and #280), and each stricter test added
alone fell back to worse drawings (#270: ELK natural width, within-rank
103 → 96; #280: dagre 39 em hard 7 → 15, measured on box sizes corrected
on 11 Dec, so to be measured again against today's 13; #445's
description: map 0-1, ELK 39 em, within-rank 13 → 11 and bends 40 → 62
without its exemption). And the tests are not one well-defined order: a
tolerance makes "not worse" non-transitive (badge gaps −0.286, −0.357,
−0.429 em: A→B and B→C pass, A→C fails, and a chain of decisions reaches C);
`compareSketches` lets (distance, bends) = (8, 9) and (7, 10) each beat the
other at 39 em.

## Decision

Words used below. **Engine drawing**: what the engine stage produces before
any proposal; it is the one reference for the whole layout. **Incumbent**: the
current winner inside a decision. **Feasible**: holds every applicable
required constraint. **Safe**: passes rule 3. **Better**: rule 4.

1. **Facts, today's scope.** One internal fact list per drawing, built from
   what `check()` already reports (contacts with band, overlaps with depth,
   route failures, viewport ids, crossing count, shared segments) plus node
   text measured for every scenario variant, which `check()` leaves out.
   `check()` does not change. Each fact has a stable identity (kind and the
   actual objects, repeated badges told apart). Crossings stay a count and
   only `node-text:` viewport ids are judged, as today; identity for them
   would be a separate change. A route failure gets deeper when its detached
   end moves farther from its box. Band and depth use unrounded values; the
   band is tracked apart from the depth (a badge at y = 46.951 and 46.949
   gives the same rounded gap but different bands). Facts are measured on
   the structural geometry.
2. **Feasibility first.** An infeasible candidate never wins. A feasible
   candidate that is safe beats an infeasible incumbent without any gain
   under rule 4; this repairs what the engine missed. Deferred constraints
   are listed by the stage that defers them; `free` is checked by the stage
   that owns it. If the final drawing is infeasible, layout returns the
   failure (#159); a decision with no better candidate keeps its incumbent.
3. **Safe against two drawings.** A candidate is safe when it passes against
   the incumbent and against the engine drawing: no new fact (entering the
   defect band counts as new); no pair deeper than its depth in that drawing
   by more than tolerance plus both allowances; total depth of enforced
   facts not above that drawing's total plus the same amount once; crossings
   not more. Raw and refined drawings are checked separately. The final
   drawing of the whole layout passes the same test against the engine
   drawing, so no chain of decisions drifts. Exemptions, a closed list:
   a. a label and its own arrow may get deeper when the presentation chosen
   for that candidate puts arrow text in the panel; the visible drawing
   then passes this rule with those labels removed;
   b. overlaps of two boxes both held by required pins, as the inspector does;
   c. crossings above a drawing that breaks a required constraint the candidate holds.
   Outside stated-placement repair (see the amendment below), a preferred constraint gets no exemption: a candidate that holds it but is not safe loses, and the drop is reported.
4. **Better, by dominance only.** Guarded measures: raw and refined hard,
   raw and refined crossings (lower is better), within-rank and rank (higher
   is better), with hard counted as `placementHard`. A safe feasible
   candidate is better than the incumbent when no guarded measure is worse
   and one is strictly better, or when all tie and neither pin distance (map
   units, rounded to 1/1000) nor bends is worse and one is lower. Several
   better candidates: drop each one another better candidate dominates the
   same way; of the rest, the first in generation order wins. That order
   comes from the map (nodes and edges as written), not from the search. No
   weights and no priority between measures: a trade between two candidates
   (X1 better in hard, X2 in crossings and rank) is decided by generation
   order and reported, until a measured decision sets a priority. A depth-only
   improvement does not win; depth only screens.
5. **Distance against bends stays open.** Rule 4 never trades one for the
   other, against the incumbent or between candidates. This changes ADR 0029,
   where either measure could decide. Bend filters (natural bend limit,
   kept preferences, ADR 0035 publishing, the +4 bends for an order gain)
   act before choosing, as filters, not as a veto after it.
6. **Shared facts, reasons and ids; separate policies.** One function
   returns the facts, and for a rejected candidate the rule and fact ids
   that rejected it; the route inspector takes conflict ids from it for
   `place-free`. Presentation keeps its own rules and only reads facts. The
   inspector may accept a safe tie, which rule 3 bounds by the engine drawing.
7. **CI per map, a rule of its own.** Each of the 92 cases (23 maps, two
   engines, two widths) is compared with an approved baseline that stores its
   facts, guarded measures, pin distance, bends and feasibility. A case fails
   on a new fact, a pair deeper than its baseline depth plus the allowance,
   total depth above the baseline's plus the allowance, a worse guarded
   measure, more distance or bends, or lost feasibility. An unchanged case
   passes. Only the author re-approves a baseline, in the pull request that
   changes it, with the cases and reasons listed; depth is always measured
   against the baseline on `main`. CI and layout count hard the same way
   (`placementHard`). The baseline lives in `test/fixtures`. Aggregate
   limits stay a separate check.
8. **Build with what is judged; diagnostics are a closed list.** ADR 0031
   holds. Each new element joins its owner's occupied extent in the change
   that draws it. Sketches check node text against other boxes and unrelated
   lines at the scale used for placement and routing. Sketches and routes
   check lines against visit numbers and callout markers on other nodes.
   The remaining diagnostic classes and the stages that will enforce them follow.
   - visit numbers against boxes and other numbers: the badge stage (#442);
   - shared segments: the reroute in #63.
     A class is enforced when its stage models it and the 92 cases pass rule 7.
     A new class joins the list only with the author's approval.

## Changes against `main`

Each is replayed on the 92 cases before it replaces the code it covers; a
loss is a STOP with the per-map table:

- the panel exemption narrows to a label and its own arrow, decided by the
  presentation chosen, not by any arrow-text defect;
- the route inspector checks crossings and screens against the incumbent too;
- total depth is bounded; the final drawing is screened against the engine
  drawing;
- a feasible repair beats an infeasible incumbent;
- several winners are chosen by dominance, then generation order, instead of
  a running best; rank and within-rank have no order between them;
- bend filters move before choosing; CI counts hard as `placementHard`.

## Options considered

- **A. Dominance alone.** Taken, with generation order for what dominance
  leaves open.
- **B. One weighted sum.** Rejected: a new defect hides behind gains elsewhere.
- **C. Dominance, then a lexicographic key.** Rejected after review: the key
  decides untested priorities (distance over bends, hard over crossings and
  rank) and disagrees with what makes a candidate eligible.

## Answers to the reviews' questions

1. One identity per kind and objects, repeated badges told apart; the band
   apart from the depth; the deepest simultaneous occurrence counts.
2. Failed narrow attempts are not compared; non-convergence is reported and
   the fallback readers get is judged. The 39 em `layout()` benchmark stays
   separate from `layoutNarrow()` convergence.
3. Hand drawings keep their coordinates (ADR 0031); they share the facts and
   diagnostics, and rule 8 applies to generated geometry only.
4. A depth-only improvement does not win (rule 4).

## Consequences

- Route and sketch screens share their facts. Both per-map and aggregate guards apply.

**Amendment, 26 Dec 2026 (#589).** In stated placement and its final screen,
a preferred hint may add crossings when it reduces the full hard-defect
count. More hard defects reject it. On a tie the previous checks apply.
Required geometry and the existing route safety checks still apply.

**Amendment, 26 Dec 2026 (#590).** After automatic placement, a reroute around a
box must reduce hard defects without introducing any. Rank the checked routes
by hard defects, new label contacts, crossings, bends and length.
