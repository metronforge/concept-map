# Two distinct integer-tick solutions

All 209 feasible prospective probes now have independently checked pairs of
integer-tick solutions. The rational classifier's existing pairs already prove
this for 173 probes. The bounded nearby search supplies pairs for the remaining 36. The other 51 probes retain their rational contradiction certificates, which
also rule out grid solutions. Earlier evidence is unchanged.

`summary.json` records the counts. Each other JSON file records one new pair,
its variable order and its prospective equalities. Each point satisfies every
normalized source bound and prospective equality, and every coordinate is an
integer multiple of 1/64 drawing unit. The independent pair checker substitutes
both points into the inputs, checks integrality, and compares their exact values.
Different fraction encodings of the same point cannot establish motion.

The existing nearby integer search now accepts an optional point to exclude.
For each missing pair, the replay finds a first grid point near the first
rational witness. It searches near the second rational witness, then near the
first grid point, excluding that first grid point in both searches. The default
search without an exclusion is unchanged. The neighborhood still runs from
floor minus one through ceiling plus one on each coordinate, with exact input-row
pruning. Search cost may be exponential. A failed search means undecided; it
proves neither uniqueness nor integer infeasibility. Tests include a region
with rational motion and exactly one grid solution, and a second integer
solution outside the searched neighborhood.

Reproduce and replay:

```sh
npm run build
node scripts/mixed-relations/test-grid-variation.mjs
node scripts/mixed-relations/grid-variations.mjs /tmp/mixed-grid-variations-replay
diff -r --exclude=README.md docs/evidence/mixed-relations/grid-variations /tmp/mixed-grid-variations-replay
```

This establishes multiple grid solutions for these probes, without claiming
that every rationally moving coordinate moves on the grid. General integer
classification, bounded solver cost and production integration remain open.
No drawing, public contract or quality threshold changes.
