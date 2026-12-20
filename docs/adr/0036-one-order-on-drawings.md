# ADR 0036: one order on drawings, one model to build and judge them

Status: proposed, revised after the first review (20 Dec 2026). Not accepted.
Builds on [ADR 0029](0029-preferred-sketch-placement.md),
[ADR 0031](0031-object-geometry.md) and [ADR 0035](0035-placement-mathematics.md).

## Context

Layout builds candidate drawings and keeps one if it passes several tests,
each added when a hole appeared:

| Where                | What "worse" means                                                                                                                      |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `compareSketches`    | more raw or refined hard defects or crossings (counts), less rank or within-rank order; on a tie, lower pin distance **or** fewer bends |
| `safeJointSketch`    | a node-text defect id the reference lacks; a required constraint broken; more crossings; a new routing defect pair                      |
| `newRoutingDefects`  | a new pair; since #445 an old pair deeper than the tolerance, unless its arrow text is in the panel                                     |
| `choosePresentation` | any hard defect counted by `placementHard`, with a one-em return rule                                                                   |
| CI sketch guards     | totals over 23 book sketches per engine and width, levels reset by hand                                                                 |

Three faults follow. The tests mix counts, pair identities and depths, so
every new way to get worse needs one more rule (#201). Candidates are judged
on geometry the step that built them did not model (routes and node text,
ADR 0031 items left open in #270 and #280); each stricter test added alone
fell back to worse drawings (#270: ELK within-rank 103 → 96; #280: dagre 39 em
hard defects 7 → 15; #201: map 0-1 at 39 em, within-rank 13 → 11). And the
comparisons are not a well-defined order: the review of this record showed
that a tolerance makes "not worse" non-transitive (badge gaps −0.286, −0.357,
−0.429 em: A→B and B→C pass, A→C fails), and that `compareSketches` lets a
challenger win both ways on (distance, bends) = (8, 9) against (7, 10).

## Decision

1. **Facts, not reports.** An internal fact list per drawing, beside the
   public `check()` report, which does not change. Each fact has a stable
   identity (kind and the actual objects, repeated badges told apart) and
   either a depth in em or a presence flag: contacts with their band, box
   overlaps with depth, route failures, viewport ids, crossings, and node
   text measured for every scenario variant (the facts `safeJointSketch`
   uses today and `check()` lacks). Facts are measured on the structural
   geometry, whatever the presentation shows.
2. **Feasibility is absolute.** A candidate that breaks an applicable
   required constraint is not eligible, whatever the reference does. Deferred
   constraints are listed by the stage that defers them; non-geometric
   requirements (`free`) are checked at the stage that owns them. If no final
   candidate is eligible, the failure is returned as today (#159).
3. **Screening against one fixed reference.** For each decision the reference
   is the drawing layout would return without the proposal. A candidate
   passes when, against that reference only: no fact is new (entering the
   defect band counts as new), no existing defect is deeper than the
   tolerance plus both measurement allowances, and crossings do not increase.
   Raw and refined drawings are screened separately. The one exemption: an
   existing arrow-text pair may get deeper when the candidate shows arrow
   text in the panel; new arrow-text pairs still fail, and the visible
   drawing is checked separately.
4. **Eligibility, then a strict weak order.** A candidate that passes rule 3
   is eligible when, against the same reference, none of the guarded
   measures is worse and at least one is strictly better: raw and refined
   hard defects, raw and refined crossings (lower is better), rank and
   within-rank order (higher is better). A pure repair is eligible
   (ADR 0029). Among eligible candidates the winner has the smallest key,
   compared lexicographically after rounding to 1/1000 em: the guarded
   measures in that order, then total defect depth, pin distance and bends.
   A lexicographic key on rounded numbers is a strict weak order, and every
   eligible candidate already beats the fixed reference, so the result does
   not depend on the order candidates are tried. Exact key ties go to the
   first candidate in a fixed generation order; no eligible candidate keeps
   the reference.
5. **Distance against bends is not decided by this record.** When the
   guarded measures all tie with the reference, a candidate is eligible only
   if it is not worse in either pin distance or bends and better in one. A
   trade (better distance, more bends) keeps the reference until a measured
   decision sets a priority. This changes ADR 0029, where either measure could
   decide, and is replayed in both input orders. The natural bend limit and
   kept preferences stay.
6. **Shared facts, separate policies.** Presentation keeps its own rules
   (one-em return, wide, narrow, panel) and only reads the facts. The route
   inspector may accept a safe tie; sketch selection needs a gain.
7. **CI per map.** Each of the 92 cases (23 maps, two engines, two widths) is
   compared with a fixed approved baseline of its facts, by rules 2–4. A
   missing case or a forbidden regression fails. Aggregate limits, including
   distance and bend ceilings, stay as a separate check.
8. **Build with what is judged.** A stage that creates part of a drawing
   models every object the screening checks that part against. Until it does,
   the contact class stays diagnostic: reported, not used to reject. The
   enforced set is fixed for all candidates of one decision. Diagnostic now:
   visit-number contacts and shared segments (as `placementHard` today), node
   text in sketch candidates (#280) and attached elements in routing (#270).
   A class becomes enforced when its stage models it and the 92 cases show no
   forbidden regression.

## Options considered

- **A. Pair-wise dominance alone.** Kept as the screening of rule 3, against
  a fixed reference; as a ranking it is a partial order and often decides
  nothing.
- **B. One weighted sum of depths.** Rejected: a new defect can hide in the
  sum behind gains elsewhere.
- **C. Dominance, then a lexicographic order.** Taken with the changes of
  rules 3–5: one fixed reference, eligibility by dominance over it (a strict
  gain wins), a lexicographic order among the eligible, distance against
  bends left open.

## Answers to the first review's questions

1. One identity per kind and pair of objects, repeated badges told apart; the
   band is tracked separately, and the deepest simultaneous occurrence
   counts.
2. Failed narrow attempts are not compared; non-convergence is reported and
   the fallback readers get is judged. The 39 em `layout()` benchmark stays
   separate from `layoutNarrow()` convergence.
3. Hand drawings keep their coordinates (ADR 0031); they share the facts and
   diagnostics, and rule 8 applies to generated geometry only.

## Consequences

- #264 (rest), #270 and #280 become one plan under this record, with the 1.0
  work.
- The #445 rule moves into rule 3; `newRoutingDefects` and `safeJointSketch`
  become callers of one screening function.
- Each rule is replayed on the 92 cases before it replaces the code it
  covers; a loss is a STOP with the per-map table.
