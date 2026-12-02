# Checked mixed-system statuses

One offline classifier now composes the earlier exact proof searches and returns
a serializable result for each rational status. A separate result checker
reconstructs the normalized input and checks the appropriate certificate:

- Contradictory: a source-row Farkas vector.
- Underdetermined: two distinct points satisfying every input bound and equality.
- Determined: one input-feasible point and two signed motion-cone Farkas vectors
  for every coordinate. No coordinate may be missing.

A failed feasibility search alone never proves contradiction. A failed motion
search alone never proves uniqueness. If the required certificates cannot be
constructed and independently checked, the classifier returns `null` and the
runner records undecided. Input normalization retains the existing requirement
for an anchor. This is an offline rational classifier, not a production solver
or a grid-feasibility claim; projection can grow exponentially.

`summary.json` records 396 checked results: the 136 original axis systems with
no prospective equality, and the 260 prospective midpoint/spacing systems.

| Inputs             | Determined | Underdetermined | Contradictory | Undecided |
| ------------------ | ---------: | --------------: | ------------: | --------: |
| Base systems       |          4 |             132 |             0 |         0 |
| Prospective probes |          0 |             209 |            51 |         0 |
| Total              |          4 |             341 |            51 |         0 |

The four determined cases are both axes of the required-pin sketch control in
both engines. These were already fixed according to the difference-bound
catalogue; they now also have whole-system motion-cone uniqueness certificates.
All earlier probe conclusions agree. This does not find additional feasible
probes or close any new coordinate questions. It makes all three proof forms
available through one checked result contract, exercised on real base controls
as well as prospective constraints. Earlier recorded evidence is unchanged.

The runner checks every complete result after a JSON roundtrip before counting
it. Only aggregate counts and the four determined case names are recorded;
the proofs are recomputed and checked on replay rather than duplicated here.
Nine focused cases with reversed bound order cover free variables, pins,
positive cycles, fractional uniqueness, mixed inequality/equality uniqueness,
coupled motion, a single pinned variable and a constant equality conflict.
Tampering checks reject missing coordinate certificates, altered points,
identical point pairs, empty contradiction proofs and unknown status tags.

```sh
npm run build
node scripts/mixed-relations/test-classify.mjs
node scripts/mixed-relations/classification.mjs /tmp/mixed-status-replay
node scripts/mixed-relations/classification.mjs /tmp/mixed-status-replay-2
diff -r /tmp/mixed-status-replay /tmp/mixed-status-replay-2
diff docs/evidence/mixed-relations/classification/summary.json /tmp/mixed-status-replay/summary.json
for script in scripts/mixed-relations/test*.mjs; do node "$script" || exit; done
npm run verify
```

Production integration, bounds on projection cost and grid feasibility remain
open. No maps, drawings, package exports or acceptance thresholds change.
