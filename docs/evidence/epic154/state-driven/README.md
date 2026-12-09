# Shared singleton operation qualification

[PR #355](https://github.com/metronforge/concept-map/pull/355) compared accepted main `2d1bba462d0df8140367bf745f8e84b6a5b7dcc6` with implementation `d5fdb913a4d04955a86996e29b891b6df228fafb` (tree `81ddfb5c80c6ac56f6cca7860d26e9307a46090a`). These are the measured revisions. The campaign used 80 of 80 combined passes.

- [pairs.csv](pairs.csv) contains all 144 paired public-layout observations in milliseconds. Each pair compares the same source and width. Both engine results and diagnostics were checked for equality.
- [observations.jsonl](observations.jsonl) preserves the original rows, raw arrays and timing summaries for the 12 engine, fixture and width combinations.
- [compare.mjs](compare.mjs) repeats the comparison using three alternating warmups and twelve retained pairs per cell. Extract the shared helpers from [the existing geometry archive](../geometry-driven/e1-geometry.tar.gz) and place the script alongside its `core.mjs` and `fixture.mjs`. Build both revisions with pinned dependencies and `npm run build`. Run `node compare.mjs /absolute/baseline /absolute/candidate`. The original run used Node 24.22.3 on a shared Linux host.
- [Independent fixture](independent-singleton.test.ts.txt) contains the reviewer's four-dimensional pivot and ownership checks. To replay, copy it to `test/unit/layout/math/independent-singleton-r2.test.ts` in the candidate checkout and run Vitest on that file.
- [Synchronization report](synchronization.md) records the separately qualified heads of PRs #351, #353 and #354 and the outstanding merge-order constraint.

The independent reviewer ran 62 focused tests and both slow architecture checks. Exact-head CI passed 2,409 fast tests in 44.2 seconds and 204 Chromium tests. The measurements cover the existing pinned and intermediate-node envelopes. Non-singleton lattice and objective admission remain open. [CI run](https://github.com/metronforge/concept-map/actions/runs/48405728523)
