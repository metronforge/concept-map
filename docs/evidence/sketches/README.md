# Frozen sketch scores

The six drawings supply 77 preferred pins. Each pair of boxes contributes
to order across a rank or along the reading direction. Distance is the
mean per box after removing each drawing's average translation. Hard counts
exclude shared segments, which the scorer lists separately.

| Engine | Width    | Within rank | Rank    |   Distance | Hard | Crossings | Bends | Joint selections |
| ------ | -------- | ----------- | ------- | ---------: | ---: | --------: | ----: | ---------------: |
| ELK    | Original | 29/32       | 438/460 | 167.463527 |    0 |         0 |   144 |                0 |
| ELK    | 39 em    | 25/32       | 431/460 | 233.197297 |    0 |         0 |   166 |                4 |
| Dagre  | Original | 22/32       | 421/460 | 220.724340 |    1 |         2 |    52 |                1 |
| Dagre  | 39 em    | 20/32       | 422/460 | 347.726228 |    4 |         3 |    74 |                4 |

These are the guard levels measured on `1cd7865`, with distance rounded up
to the next millionth. The [original reports](solver/) and their subtotals
preserve the earlier measurements. In particular the 39 em reports predate
the narrow text and number sizing corrections. The separate per-drawing
checks use the frozen rows in `test/fixtures/drawing-baseline`.

To measure the current implementation, run from the repository root:

```sh
npm run build
for engine in elk dagre; do
  node scripts/sketches/score.mjs ".cache/$engine/raw" "$engine"
  node scripts/sketches/score.mjs ".cache/$engine/narrow" "$engine" 39
done
```

The [historical return-arrow trace for 2-1](https://github.com/metronforge/concept-map/blob/022bff7/docs/evidence/sketches/dagre-2-1.md)
compares aligned ports at both widths. Run
`node scripts/sketches/trace-dagre-2-1.mjs` with the build from `a6f6671`.
The [earlier collection](https://github.com/metronforge/concept-map/tree/1cd7865/docs/evidence/sketches)
records the other historical experiments with the inputs and tools of that revision.
