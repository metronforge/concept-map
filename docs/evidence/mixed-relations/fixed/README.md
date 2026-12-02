# Fixed coordinates in mixed systems

These offline reports certify 281 fixed coordinates in the 209 rationally
feasible prospective systems. A system can have fixed coordinates and still be
underdetermined. All 209 retain their earlier checked nonzero shifts.

| Profile               | Fixed | Moving in existing pair | Coordinate not decided |
| --------------------- | ----: | ----------------------: | ---------------------: |
| Book, authored        |    91 |                     159 |                   1225 |
| Book, benchmark hints |   130 |                     123 |                    600 |
| Examples, dagre       |    30 |                      73 |                     53 |
| Examples, ELK         |    30 |                      70 |                     56 |
| Total                 |   281 |                     425 |                   1934 |

There are 2,640 coordinate occurrences, counting each prospective probe
separately. Before this pass there were no mixed fixed-coordinate reports.
The moving counts reuse the two independently checked points in the variation
reports. Equal coordinates in that pair do not establish that a coordinate is
fixed. A failed fixed-certificate search leaves it undecided, not moving.
The corpus fixed counts include pins and coordinates already fixed by source
bounds; they do not claim that the prospective equalities fixed new boxes.

For each candidate fixed coordinate, start with a checked feasible rational
point. Retain exactly the source bounds tight at that point and set their gaps
to zero. Set prospective equality constants to zero too. Every difference from
this point to any feasible point obeys this homogeneous motion cone. Add a
bound requiring the coordinate motion to be at least one. Repeat for the
negative sign. Any nonzero motion can be positively rescaled to satisfy one
of these bounds. Two checked contradictions therefore prove the coordinate
cannot change. This also permits a whole-system uniqueness proof when every
coordinate has such a pair, although no corpus system is unique.

The producer uses exact source-space Fourier–Motzkin projection. The checker
first substitutes the starting point into all original bounds and equalities.
It reconstructs tight rows from the original inputs and point, then checks
both sparse Farkas vectors with the earlier independent checker. It does not
run projection, use a nullspace or trust producer tight-row indices. The same
cone reconstruction is shared with the producer; the proof checker owns it.
Both signs are required. Each vector sums cone rows to `0 >= positive` with
nonnegative bound weights and signed equality weights.

`<profile>/<map>/<axis>-<probe>/<coordinate-index>.json` is one report per fixed
coordinate. It holds its variable name, index, checked point and two Farkas
vectors (positive motion first). Edge indices address tight source bounds in
original order, followed by the signed motion bound. Probe indices address the
homogeneous prospective rows. `summary.json` contains the counts above.
All reports stay below 500 lines. Source bounds and prospective rows are rebuilt
by the same corpus builder as the earlier reports; existing variation reports
supply the candidate points.

```sh
npm run build
node scripts/mixed-relations/test-fixed.mjs
node scripts/mixed-relations/fixed-coordinates.mjs
node scripts/mixed-relations/fixed-coordinates.mjs /tmp/mixed-fixed-replay
diff -r --exclude=README.md docs/evidence/mixed-relations/fixed /tmp/mixed-fixed-replay
```

Nine focused cases include a coordinate fixed only by a general equality and
two one-sided inequalities, fractional fixed values, fully determined systems,
partial fixedness, coupled motion, slack bounds and both signs of unbounded
motion. Tests reverse source rows and reject missing sign proofs, changed
coordinates, missing bounds/equalities, invalid points and malformed rationals.

Projection can grow exponentially and stays offline. These are rational
uniqueness certificates, not a grid-feasibility algorithm or a production mixed
solver. No earlier evidence, package code, drawings or thresholds change.
