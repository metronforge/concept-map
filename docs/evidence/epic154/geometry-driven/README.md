# Geometry-driven E1 placement measurements

Accepted E0: `94d701a83a145d0f50d573fc33b618b41796ce72` / tree `cb21a91d9c75f3e8f92c16cccf295c0f11e20ba9`. Prior E1: `72db1b520355ff5e8259acd242a70d6d6d07ff4d` / tree `e7227ec157c203574f36e68f1369eba013c242cb`. Corrected E1: `ac0324be072b7029ca35bf41118734bacbaa8fc5` / tree `84c1144592c7148dabcce2e6f795480b65b7e226` (same source as local `b52a98ea80a54a5c541f0efbc904afddc1c61885`). Isolated composition tree `42474c2f454195d982e72e5d817a95c34005b6cf` applies #351 code and tests from `987d7b555bf00d74f3fcfc92847884ea908c9696` and #353 code and tests from `609de6dbcca0e0f69416f47bcaf847cb4fe36fdc`. This staging tree is an experiment, with no candidate or release dependency.

Node v24.22.3, Linux x86_64, 4 CPU cgroup, 16 GiB memory cgroup, pinned dependencies from the common lockfile. Builds, CI and other workers overlap; this is shared host attribution, not a latency gate.

## Reproduction

Create detached worktrees at the four source identities above. For the combined variant use a fresh corrected E1 checkout and pipe `git diff 94d701a 987d7b5 -- src test` and `git diff 94d701a 609de6d -- src test` separately into `git apply --index` there. Verify the combined tree with `git write-tree`. Install pinned dependencies and run `npm run build` in all four trees. Use absolute paths BASE, PRIOR, CORRECTED, COMBINED. Copy the corrected and combined dist directories separately into clean TRACE and COMBO_TRACE roots with dependency links. From this archive run:

```sh
node instrument.mjs "$TRACE"
node instrument.mjs "$COMBO_TRACE"
node paired.mjs pairs.json "$BASE" "$PRIOR" "$CORRECTED" "$COMBINED" "$TRACE" "$COMBO_TRACE"
python3 cold.py "$PRIOR" "$CORRECTED" cold.json
```

Timed warm calls use unmodified output code. Sixteen observations per variant per cell after four rotated warmups. Trace calls separately observe actual admission, not just output parity. Timed input and output public errors plus unsupported reports match across all variants. Four cold mode/engine cells retain seven separate Node processes per variant. Both bounded exact-slice admissions, one natural admission for each narrow request, and G-independent off-grid rational membership with legacy fallback were checked. Narrow traces do not imply adoption of revised measurements. Stage and poll timing is nested instrumentation and should not be summed into wall time.

## Warm median milliseconds

| Engine and cell        |    E0 | Prior E1 | Corrected E1 | Isolated combined |
| ---------------------- | ----: | -------: | -----------: | ----------------: |
| Dagre grid natural     | 33.57 |    97.92 |         5.65 |              5.14 |
| Dagre grid narrow      | 30.91 |    87.34 |        28.52 |             24.49 |
| Dagre mixed natural    | 14.57 |    29.81 |         3.13 |              2.33 |
| Dagre mixed narrow     | 27.76 |    49.07 |        22.68 |             19.80 |
| Dagre off-grid natural | 16.03 |    67.13 |        16.27 |             16.71 |
| ELK grid natural       | 16.06 |    54.55 |         8.96 |              7.62 |
| ELK grid narrow        | 31.51 |    83.55 |        27.87 |             28.40 |
| ELK mixed natural      | 35.45 |    53.50 |        10.71 |             10.04 |
| ELK mixed narrow       | 37.44 |    59.70 |        29.10 |             29.93 |
| ELK off-grid natural   | 20.40 |    64.85 |        17.85 |             18.79 |

All medians, p90/p95 and 640 raw warm times are in pairs.json. The corrected and isolated-combined counters match. Grid/mixed/off-grid use 655/740/535 polls, 124/127/118 charged arithmetic, 255/279/238 peak committed logical slots and 0 live storage after release. Earlier exact predecessor traces used 30436/15724/29916 polls and 2061/1027/2067 arithmetic on the same families. Corrected engine variants both show zero objective and lattice-producer calls through the new path. #353's affine redundancy improvement is not reached by direct singleton evaluation. #351 can specialize still-executed budget debits without changing counters; noisy combined wall times are not assigned causally to either patch.

Separate fresh-process first-layout medians prior→corrected: Dagre grid 203.26→65.13 ms, Dagre mixed 219.76→73.77, ELK grid 438.48→260.28, ELK mixed 247.83→214.01. Import time and raw cold pairs are in cold.json. No routed, preferred or general objective placement envelope is inferred.

## Download the evidence

| File                                                       | Contents                                                                     |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------- |
| [e1-geometry.tar.gz](e1-geometry.tar.gz)                   | Warm and cold observations, admission traces, counters, fixtures and scripts |
| [warm-summary.csv](warm-summary.csv)                       | Warm median, p90 and p95 by engine, layout, width and build                  |
| [independent-controls.tar.gz](independent-controls.tar.gz) | Singleton and nonzero-kernel D fixtures with replay instructions             |
| [affine-zero.tar.gz](affine-zero.tar.gz)                   | Standalone and combined #354 measurements, raw pairs and replay scripts      |
| [Campaign accounting](campaign-accounting.md)              | Budget and qualification limits                                              |

The [ABS comparison](https://github.com/metronforge/concept-map/tree/3bf435ab4833e6a1338f47bada21abcddf2aecd2/docs/evidence/epic154/abs-comparison) and [frozen-data and dense-panel extension](https://github.com/metronforge/concept-map/tree/4d57496459705cd8d18ccb4b9522f8efeda2a4e6/docs/evidence/epic154/abs-comparison/dense-extension) are retained in #353.
