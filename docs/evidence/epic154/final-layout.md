# Paired complete-layout qualification

The base is [E1/C2 `842b84a2b5363f6563da66ddc39c0660fa2c0cbb`](https://github.com/metronforge/concept-map/commit/842b84a2b5363f6563da66ddc39c0660fa2c0cbb), tree `c1da8fa8001507365eef9984186e2e1746a0ca57`. The head is [accepted main `782b71ae42d755cb8a265311318d968c88dcc238`](https://github.com/metronforge/concept-map/commit/782b71ae42d755cb8a265311318d968c88dcc238), tree `6388d21fb50b63dd4844f394368a6a7a1c8d8598`. This pair isolates the accepted legacy mixed-placement cleanup. The independently checked exact admission slices, constructed half-tick controls and browser measurements are covered in the [E1 evidence](e1-acceptance/README.md) and [cleanup qualification](cleanup.md).

## Method

- Three actual book maps (`1-1`, `1-2`, `2-4`) each run with no stated hints, required pins from the original hand-drawn centers, and preferred pins from those same centers. The existing mixed `relations` example supplies a separate application control. All cases retain scenario intent. No random inputs or seeds are used.
- Each fixture runs on Dagre and ELK at natural width and 30 em with the bundled font table. The paired runner hashes each generated source and checks base/head equality. One fresh Node process per cell runs the first request and then five repeats on the same engine. The pair runs serially, alternating base-first and head-first.
- The timing bracket is the complete public `layout()` request, including validation, measurement, engine work, responsive re-entry, routing, annotation placement and diagnostic callbacks. It excludes preprocessing, module setup and the independent `check()` call. The first request is cold with respect to layout execution and lazy stages. The runner separately records initial module setup. It does not clear the OS page cache.
- The runner independently checks resolved geometry with the public checker and the same font table, using the final-width text floor. It records the full resolved-value hash, hard defects, route defects, crossings, required verdict counts, diagnostic paths and public refusal kinds. Geometry hard counts apply to the sampled drafts. A successful return from public non-strict `layout()` carries no claim of a defect-free drawing.
- The `place()` adapter count measures engine proposals, including width and retry calls. It does not count internal branch or preference trials. Whole-process peak RSS includes module loading and checks. It cannot identify solver-specific allocations or distinguish the first request's peak from later peaks.
- Cloud Linux x86-64 kernel 6.18.64, Intel Xeon Platinum 8573C, four CPU-equivalents and a 16 GiB cgroup memory limit. Node 24.22.3, TypeScript 6.0.3, Dagre 3.1.3, ELK 0.12.1, and Zod 4.6.7. Parallel workspace activity was uncontrolled. Timing describes this run and carries no statistical or browser latency guarantee.

## Reproduce

Run from the repository root containing this report. Install the pinned lockfile and run `npm run build` in both worktrees. The paired harness accepts their absolute paths and keeps cell scratch files outside both trees.

```sh
git worktree add --detach /tmp/epic154-e1 842b84a2b5363f6563da66ddc39c0660fa2c0cbb
git worktree add --detach /tmp/epic154-z 782b71ae42d755cb8a265311318d968c88dcc238
(cd /tmp/epic154-e1 && npm ci && npm run build)
(cd /tmp/epic154-z && npm ci && npm run build)
node docs/evidence/epic154/final-layout.mjs /tmp/epic154-e1 /tmp/epic154-z > /tmp/epic154-final-layout.json
node docs/evidence/epic154/final-layout.mjs --summary /tmp/epic154-final-layout.json
node docs/evidence/epic154/final-layout.mjs --csv /tmp/epic154-final-layout.json > /tmp/epic154-final-layout.csv
```

Raw local observations are outside the tracked tree. Timing percentiles use nearest rank (`ceil(n × p)`, one-based), including refused requests, and pool matching cells within each engine and width. The example is included in each pool. This is a fixed qualification corpus rather than a representative production distribution.

## Results

All 40 paired cells matched the generated source hash. Each revision
completed 240 requests. Each of the 240 paired outcomes matched for
resolved-value hash or refusal kind and message, preference diagnostics,
checker results, and proposal count. All six requests within each cell
produced the same outcome. The report's [aggregate CSV](final-layout.csv)
includes one row per paired cell with timing and first-request quality data.
The untracked raw capture is available for the author's archive as
`epic154-z-final-layout.json.gz`. Its uncompressed SHA-256 was
`f1245f7cf3bfdd369565243f011022474197c2ce4c599eca037672af2acc49bd`.

- Both revisions returned 204 drawings and refused 36 requests. The six refused cells were the three 30 em book maps with required pins, on both engines. Each refusal was `same-rank-routing`, with the same conflicting source paths and arrows in the paired request. This is a routing outcome with no conclusion of mathematical infeasibility. No public `undecided` occurred in this corpus.
- Each revision recorded 1,596 preferred-pin drops tagged `contradiction`, six optional-relationship drops tagged `unsupported` and six optional-between drops tagged `unsupported`. These are counts of callback entries across repeats. They describe public diagnostics for the sampled scopes.
- No returned drawing had a broken required check or broken route. Eighteen returned drawings per revision had at least one hard defect (maximum three), and 24 had at least one crossing (maximum two). These are matching legacy non-strict geometry outcomes.
- Half of each revision's requests made one engine proposal and half made two. See [diagnostic work counters](final-counters.md) for separate instrumented counts of equality, lattice, branch, preference, rational and accounting operations on the same source-cell construction. These instrumentation counts are separate from the unmodified timing run.

Each row pools ten fresh first requests and 50 warm repeats. With ten
observations the cold p95 is the maximum. Import timing is per cell.

| Engine | Width   | Revision | Cold p50 / p95 / max (ms) | Warm p50 / p95 / max (ms) | Import p50 / p95 / max (ms) | Peak RSS (MiB) |
| ------ | ------- | -------- | ------------------------: | ------------------------: | --------------------------: | -------------: |
| dagre  | natural | Base     |         170.7 / 820 / 820 |       60.6 / 645.3 / 1109 |        86.4 / 256.2 / 256.2 |          215.7 |
| dagre  | natural | Head     |     185.9 / 711.1 / 711.1 |      68.6 / 543.9 / 672.2 |        86.3 / 159.8 / 159.8 |          214.7 |
| dagre  | 30      | Base     |         596 / 4954 / 4954 |   477.1 / 5417.7 / 7712.1 |        87.9 / 176.8 / 176.8 |          238.2 |
| dagre  | 30      | Head     |   548.6 / 7443.5 / 7443.5 |   452.5 / 5832.7 / 6085.7 |        91.6 / 332.3 / 332.3 |          242.9 |
| elk    | natural | Base     |   298.4 / 1081.1 / 1081.1 |      72.7 / 734.3 / 837.9 |       168.4 / 271.5 / 271.5 |          241.5 |
| elk    | natural | Head     |     293 / 1078.2 / 1078.2 |        74.4 / 784.1 / 857 |       155.7 / 199.5 / 199.5 |          242.7 |
| elk    | 30      | Base     |  1213.4 / 6498.2 / 6498.2 |  1074.6 / 7377.2 / 7609.1 |       175.4 / 206.6 / 206.6 |          252.1 |
| elk    | 30      | Head     |  1273.7 / 7862.8 / 7862.8 |  1169.4 / 7625.2 / 8433.4 |       177.7 / 201.2 / 201.2 |          247.7 |

Within-cell warm ranges had medians of 56.5 ms (base) and 65.4 ms (head);
the widest ranges were 2.55 s and 1.64 s. The shifts differ by regime
and percentile. This run establishes the observed compatibility and
exposes the cost of narrow preferred-pin work. Its sample size, repeated
requests and shared-host variability leave whole-layout speedup unestablished.
