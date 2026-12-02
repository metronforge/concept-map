# Bounded internal rational feasibility

The typed internal search eliminates integer linear equalities exactly, projects
normalized tick bounds into the remaining affine space, and restores a rational
point after Fourier–Motzkin elimination. Feasibility and contradiction searches
share row compaction, variable selection and bounded projection. Reconstruction
uses an iterative stack, preserving parameter slots when elimination changes
the variable order. There is no package export or layout caller.

A separate checker substitutes the returned point directly into every original
bound and equality. It uses rational arithmetic but no equality elimination,
nullspace, projection or reconstruction. The audit also serializes each point
and checks it with the earlier offline input-row checker.

`summary.json` exercises direct bounded search on all 396 corpus systems:
136 base systems and 260 prospective midpoint/equal-spacing probes. Source
same-rank and pin equalities are included before eliminating the equalities.
All 345 feasible systems return checked rational points, with zero budget
misses; all 51 contradictory controls return no point. The earlier checked
Farkas proofs establish those contradictions, not this failed point search.
Before this move no feasibility points were checked through a bounded typed
projection. These are existing feasible cases, not newly resolved statuses.

The 10,000-row cap counts all input bounds, two input rows per equality, and
projected rows before compaction, including rows carried through without the
eliminated variable. Pair counts are checked before generating combinations.
Binary search finds the minimum successful budget per feasible system; the
largest is 1,115 rows for `book/authored/0-1/rank-midpoint`. Budget exhaustion
returns `null`, which proves no mathematical status. The cap does not bound
rational bit size, input width, equality elimination cost or elapsed time.

The offline affine wrapper retains its JSON contract with this same cap. All
209 recorded feasibility reports replay byte-for-byte, as do the 396 status
counts, 51 bounded contradiction counts and grid-variation reports. Focused
unit cases check fractional and bigint points, empty and constant systems,
coupled directions, elimination order, exact budget boundaries and malformed
or tampered inputs. A 500-case generated test compares feasibility against the
independently computed range of a linear form over a two-variable box.

```sh
npm run build
npx vitest run test/unit/relations/mixed-feasible*.test.ts
node scripts/mixed-relations/bounded-feasibility.mjs /tmp/mixed-bounded-feasible
diff docs/evidence/mixed-relations/bounded-feasibility/summary.json /tmp/mixed-bounded-feasible/summary.json
node scripts/mixed-relations/feasibility.mjs /tmp/mixed-feasible-replay
diff -r --exclude=README.md docs/evidence/mixed-relations/feasibility /tmp/mixed-feasible-replay
node scripts/mixed-relations/classification.mjs /tmp/mixed-status-replay
diff docs/evidence/mixed-relations/classification/summary.json /tmp/mixed-status-replay/summary.json
node scripts/mixed-relations/bounded-certificates.mjs /tmp/mixed-bounded-replay
diff docs/evidence/mixed-relations/bounded/summary.json /tmp/mixed-bounded-replay/summary.json
node scripts/mixed-relations/grid-variations.mjs /tmp/mixed-grid-replay
diff -r --exclude=README.md docs/evidence/mixed-relations/grid-variations /tmp/mixed-grid-replay
for script in scripts/mixed-relations/test*.mjs; do node "$script" || exit; done
npm run verify
```

Production status integration and bounded uniqueness/motion searches remain
open. Other offline searches remain unbounded. Rational feasible points do not
prove grid feasibility or uniqueness. Drawings, acceptance thresholds and
recorded earlier evidence are unchanged; no runtime speedup is claimed.
