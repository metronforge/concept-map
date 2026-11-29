# Ordered relation explanation benchmark

`explanations-before.json` times revision `ae17067`, the last revision before
incremental explanation. `explanations-after.json` times this branch. The
`main` branch has no `explainRelations`, so it cannot be the before run.

Each report has 46 systems: a rank and cross-axis relation system for each of
23 book drawings. The script uses hand-drawn boxes, edges between boxes, one
required pin, and same-rank hints for boxes sharing an exact rank centre.
It also builds deterministic acyclic systems of 50, 200 and 500 relations.
Each median is from five complete calls after one warm-up. These are timing
samples, not a cross-machine performance guarantee.

Reproduce from the repository root after `npm run build`:

```sh
node scripts/benchmark-relations.mjs > docs/evidence/solver-2/explanations-after.json
mkdir -p /tmp/concept-map-relations-before
git archive ae17067 | tar -x -C /tmp/concept-map-relations-before
ln -s "$PWD/node_modules" /tmp/concept-map-relations-before/node_modules
npm run build --prefix /tmp/concept-map-relations-before
node scripts/benchmark-relations.mjs /tmp/concept-map-relations-before > docs/evidence/solver-2/explanations-before.json
```

The rank and cross systems are benchmark inputs; they are not changes to the
book drawings. Browser and layout equivalence are checked separately.

`preferred-sketch-routing.json` compares the 23 preferred book sketches before
and after routing all arrows together when their boxes move. The before build
is revision `8bd1d27`; the after build includes the sketch routing change.
Both runs use `node scripts/sketches/score.mjs` after `npm run build`.
The full per-map reports are in `docs/evidence/sketches/`; only maps 4-3 and
6-2 changed. Browser checks use real fonts separately.

`linear-equalities-layout.json` compares the revision before derived positions
were checked as exact linear equalities (`26964ae`) with this branch. The 23
preferred book sketches, their summary, the 23 book quality reports and the
six example layouts in the example quality report were byte-identical. Build
each revision, run `node scripts/sketches/score.mjs` and
`node scripts/quality-baseline.mjs`, then compare the generated JSON files.
The quality reports in this comparison are regenerated in temporary checkouts;
they do not replace the recorded quality baseline.
