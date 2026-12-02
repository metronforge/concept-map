# Moving coordinates in mixed systems

The targeted search closes all 1,934 coordinate questions left by the earlier
fixed-coordinate pass. Across the 209 feasible prospective systems, 281 of
2,640 coordinate occurrences are fixed and 2,359 can move over the rationals.
None remain undecided. Each occurrence counts a variable in one probe;
these are not counts of distinct boxes. System classification stays at
209 underdetermined and 51 contradictory probes.

| Profile               | Fixed | Moving before | Moving after | Undecided after |
| --------------------- | ----: | ------------: | -----------: | --------------: |
| Book, authored        |    91 |           159 |         1384 |               0 |
| Book, benchmark hints |   130 |           123 |          723 |               0 |
| Examples, dagre       |    30 |            73 |          126 |               0 |
| Examples, ELK         |    30 |            70 |          126 |               0 |
| Total                 |   281 |           425 |         2359 |               0 |

The producer reuses the earlier exact motion search, now restricted to a
requested coordinate. It tries both signs of each equality-basis direction
that changes this coordinate, then both signed tight-cone projections for that
coordinate. Slack source bounds cap the finite step. The independent checker
substitutes both points into every original bound and probe equality and
compares the requested rational coordinate by cross multiplication. Movement
elsewhere does not suffice. A failed search still means undecided, never fixed.

The runner independently rechecks all 281 earlier fixed certificates and the
209 earlier point pairs. It then searches pending coordinates. When a new pair
also moves other pending coordinates, each is checked and recorded with that
same pair. This run needs 1,211 additional pairs to prove the 1,934 newly decided
occurrences. Previously fixed coordinates are not searched again. Earlier
reports are unchanged; the fixed folder's counts describe the preceding pass.

`summary.json` records totals and profile counts. Four sample reports, one per
profile, retain the generator's paths:

- `book/authored/0-1/cross-equal-spacing/11.json`
- `book/benchmark/0-1/cross-equal-spacing/11.json`
- `examples/dagre/coffee/cross-midpoint/3.json`
- `examples/elk/coffee/cross-midpoint/3.json`

Each report holds the target index, all newly proved moving indices, variable
order and two rational input-feasible points in ticks. Full proof output is
reproducible under `/tmp`; only the summary and samples are tracked to keep
recorded evidence small. The full run checks every proof before writing it.
All generated reports are at most 105 lines in this run, below the 500-line
limit. This does not change any earlier recorded proof to satisfy a check.

```sh
npm run build
node scripts/mixed-relations/test-coordinate-variation.mjs
node scripts/mixed-relations/test-variation.mjs
node scripts/mixed-relations/moving-coordinates.mjs /tmp/mixed-moving-replay
node scripts/mixed-relations/moving-coordinates.mjs /tmp/mixed-moving-replay-2
diff -r /tmp/mixed-moving-replay /tmp/mixed-moving-replay-2
python3 - <<'PY'
from pathlib import Path
recorded = Path('docs/evidence/mixed-relations/moving')
replayed = Path('/tmp/mixed-moving-replay')
for file in recorded.rglob('*.json'):
    assert file.read_bytes() == (replayed / file.relative_to(recorded)).read_bytes()
PY
npm run verify
```

Six focused cases test coordinate-specific results with reversed source order:
free coordinates beside a pin, coupled positive and negative motion, fixedness
from a general equality and inequalities, fractional step caps and a fractional
fixed coordinate. Further checks reject unrelated motion, invalid indices,
invalid starting points, missing points and malformed rational values.
The earlier system-wide checker and producer keep their default behavior.

Projection may grow exponentially and remains offline. These proofs establish
rational coordinate variation, not unbounded motion, independent simultaneous
movement, grid feasibility or a production mixed solver. No package code,
drawings, acceptance thresholds or public contracts change. No runtime gain
is claimed; browser specs and screenshots are unnecessary for this change.
