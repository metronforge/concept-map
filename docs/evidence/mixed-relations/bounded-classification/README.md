# Bounded internal mixed-system statuses

The typed internal classifier now composes the existing exact feasibility,
contradiction, motion and fixed-coordinate searches. Before this pass, only the
offline JavaScript classifier assembled whole-system statuses. The typed path
now checks all 396 corpus systems: four determined, 341 underdetermined and 51
contradictory, with zero budget misses at 10,000 rows per projection search.
These are existing mathematical classifications, not newly resolved cases.

A contradictory result contains original-row Farkas weights. An underdetermined
result contains two distinct feasible rational points. A determined result
contains a feasible point and two signed tight-cone contradiction certificates
for every variable. A separate checker calls only input-row proof checkers;
it trusts no projection or elimination. Failure to find a point or a motion
never establishes a status. Missing proofs or budget exhaustion return null.

`summary.json` records coverage and status counts by input profile. The command
builds the same 136 base systems and 260 prospective probes as the offline
classifier, including its source equalities. Every result passes both the typed
checker and the older offline checker after conversion to its JSON proof format.
Its status must also match the earlier classifier. It fails on any missed or
unchecked result. Earlier recorded evidence is unchanged.

The row cap applies separately to each projection, including each signed motion
or fixedness cone. A whole call makes at most `2 + 4 * variable count` searches;
this is not one shared total row cap. Equality elimination, rational bit size,
input width, checking cost and wall time remain unbounded. Rational statuses do
not classify integer-grid solutions, and no coordinates are rounded.

Focused cases cover all three mixed statuses, input order, empty and fractional
systems, exhausted searches, incomplete fixedness proofs, changed input rows,
changed feasible points, identical motion points and altered Farkas weights.
Another 500 generated cases check the known statuses of positive weighted sums
on translated nonnegative quadrants.

```sh
npm run build
npx vitest run test/unit/relations/mixed-classify*.test.ts
node scripts/mixed-relations/bounded-classification.mjs /tmp/mixed-bounded-status-replay
diff docs/evidence/mixed-relations/bounded-classification/summary.json /tmp/mixed-bounded-status-replay/summary.json
node scripts/mixed-relations/classification.mjs /tmp/mixed-status-replay
diff docs/evidence/mixed-relations/classification/summary.json /tmp/mixed-status-replay/summary.json
for script in scripts/mixed-relations/test*.mjs; do node "$script" || exit; done
npm run verify
```

There is no layout caller, public export, drawing or quality-band change.
Production integration remains open; this completes bounded internal rational
status orchestration, not the task's full mixed solver integration.
