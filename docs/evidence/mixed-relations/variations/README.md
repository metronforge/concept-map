# Checked mixed-system variation

These offline reports add a checked nonzero finite shift to 204 of the 209
rationally feasible prospective probes. Each pair of distinct points satisfies
all original difference bounds and prospective equalities. Their difference
therefore proves underdetermination, without trusting the search's basis or
status. This is a system-level claim: it does not imply every box can move.

| Profile               | Feasible | Checked underdetermined | Uniqueness undecided |
| --------------------- | -------: | ----------------------: | -------------------: |
| Book, authored        |       91 |                      91 |                    0 |
| Book, benchmark hints |       58 |                      58 |                    0 |
| Examples, dagre       |       30 |                      28 |                    2 |
| Examples, ELK         |       30 |                      27 |                    3 |
| Total                 |      209 |                     204 |                    5 |

The producer starts with the existing feasible point and tries each sign of
an equality-nullspace basis direction. Anchors, source equalities and prospective
rows define that nullspace. A decreasing input gap caps the step by its exact
rational slack divided by the negative slope; the step is at most one. A zero
step rejects that direction. The separate checker substitutes both points into
every original bound and equality, then compares rational coordinates by cross
multiplication. It does not use solver statuses, basis vectors or shift metadata.

A failed search is **not** a uniqueness certificate. A focused regression has
two free coordinates constrained equal by opposite inequalities: neither basis
line moves from the chosen point, although their sum does. Other tests cover
one-sided motion, negative directions, fractional step caps, explicit equalities,
fully pinned points, fixed coordinates from opposite inequalities, an invalid
starting point and tampered proofs. Equal values with different denominators
do not count as distinct points.

`<profile>/<map>/<axis>-<probe>.json` stores the prospective rows, variable
order and two exact rational points, in ticks. `summary.json` contains checked
counts, profile totals and the five unresolved uniqueness cases. Source bounds
are reconstructed by the same corpus builder as the earlier catalogue. All
51 contradictory probes are rechecked using original-row Farkas certificates;
all 209 feasible starting points are also independently checked on replay.

```sh
npm run build
node scripts/mixed-relations/test-variation.mjs
node scripts/mixed-relations/variations.mjs
node scripts/mixed-relations/variations.mjs /tmp/mixed-variation-replay
diff -r --exclude=README.md docs/evidence/mixed-relations/variations /tmp/mixed-variation-replay
```

Earlier catalogue, contradiction and feasibility reports are unchanged. These
pairs certify rational variation, not grid variation or unbounded movement.
Complete uniqueness certificates, production status handling and general grid
feasibility remain unfinished. No production code, drawings, thresholds or
public contracts change; no runtime improvement is claimed.
