# Dense equality comparison extension

Four same-session passes audited frozen evidence, built a genuinely dense high-rank exact panel, replayed original Task 8A inputs, and prepared this handoff. No upstream or implementation files changed. The archive extends the earlier ABS comparison and uses its established Concept Map commit `94d701a83a145d0f50d573fc33b618b41796ce72`, tree `cb21a91d9c75f3e8f92c16cccf295c0f11e20ba9`. Local timings are descriptive under shared four-CPU cloud execution, not deployment thresholds.

## Frozen application evidence

The reference [abs-apps tree](https://github.com/metronforge/abs-apps/tree/ae9b662d7f5755418aa80f31ade1fffcbefebafd) contains 435 retained numerical records and 434 verified distinct non-null pairs after Task 8. Task 7 contributes 399 records, including 211 with maximum dimension at least 1,024 and 280 with at least 100 rows. H080 retains unresolved input identity. The corpus is neither a completed 1,000-case run nor exact source certification. We read all nine referenced artifacts at the pinned revision, including the materializer and manifest. Their blob IDs, selected case input hashes and timings, and the Task 8 build hashes are in `frozen-selection.json` and `frozen-scale-selected.json`. The materializer creates dense binary64 solver arrays even for sparse native sources. Generic size chains do not preserve every planned generator regime. Rounded radiometric data and realification have numerical provenance, not universal exact rational rank.

| Frozen case           | Rows × columns | Numerical solver rank interval | Numerical status | Combined API, historical → dedicated final-build |
| --------------------- | -------------: | -----------------------------: | ---------------- | -----------------------------------------------: |
| N016 graph gauge      |    2048 × 2048 |         [2047,2048] historical | INFINITE         |                               132.062 → 13.339 s |
| N020 graph gauge      |    4096 × 4096 |         [4095,4096] historical | INFINITE         |                              253.955 → 141.090 s |
| N065 regression       |    2048 × 2048 |         [1633,1679] historical | UNDECIDABLE      |                                24.488 → 17.938 s |
| N069 regression       |    4096 × 4096 |         [3251,3633] historical | UNDECIDABLE      |                              208.179 → 132.135 s |
| N083 RBF              |    1024 × 1024 |            [13,17] final-build | UNDECIDABLE      |                            unavailable → 3.331 s |
| N138 radio, realified |    1024 × 2048 |             [20,26] historical | UNDECIDABLE      |                            2.964 s → unavailable |
| N141 radio, realified |    2048 × 4096 |             [20,26] historical | UNDECIDABLE      |                           23.693 s → unavailable |

The columns separate recorded runs, not paired speedups. Even within Task 7, dedicated historical comparators for the graph sentinels differ from the Task 5 raw records tabulated here. Large sentinel exact ranks and achieved nonzero counts were not independently established in this extension. “Dense” is source/representation metadata for these sentinels. The regression sentinels' planned duplicate-column label did not materialize. No large sentinel was rerun. The final numerical build is solver `223bd2b87ca74183df834b2abe136cfc9d5de665`, tree `9d857904ed27ab03e0afe99bf3e3086d9a92fd32`, distinct from the local native v0.5.0 split-API reference `9e189869b55dbe0d95adcac92c796cee708ed269` at tree `eb54eb7146002070c3a1acf14c792d114d77b154`.

## Exact replay of four frozen inputs

The four published `results/task8-targeted-expansion/inputs/T8-{012,013,016,017}.npz` files are original upstream binaries, not analogues. Before conversion, Python checks every file SHA-256 against the frozen manifest. `float.as_integer_ratio()` recovers the exact rational value of each stored binary64 entry. Independent BigInt denominator-clearing elimination verifies the rank increase after appending b. Separately replayed left-null weights prove a nonzero residual, and each exact method supplies its independently checked contradiction. All A/b hashes are retained in the manifest.

| Case   | Exact r / nullity |  Nonzeros | Exact left-null residual | Frozen operational result |
| ------ | ----------------: | --------: | ------------------------ | ------------------------- |
| T8-012 |            31 / 1 | 64 / 1024 | 1801/562949953421312     | INFINITE                  |
| T8-013 |            31 / 1 | 64 / 1024 | 11259/35184372088832     | INCONSISTENT              |
| T8-016 |            15 / 1 |  60 / 480 | 27029/9007199254740992   | INFINITE                  |
| T8-017 |            15 / 1 |  60 / 480 | 168885/562949953421312   | INCONSISTENT              |

All four stored systems are exactly inconsistent. The difference for T8-012 and T8-016 is an operational tolerance boundary. The frozen nearby masks accepted both INFINITE and INCONSISTENT profiles. This is compatible with nearby certification and does not establish exact feasibility. “All-nonzero rows” in the original report describes absence of zero rows, not full matrix density.

## Separate generated exact panel

Each matrix is a product of positive integer factors with independently rank-certified leading strictly diagonally dominant blocks, optionally row-scaled by positive fractions. The independent oracle also checks full-matrix rank. Every cell is nonzero. Known rational witnesses generate b via exact source arithmetic. Dependent mismatches duplicate one nonzero row with a different constant, and the oracle checks augmented rank. Same-seed forward/reverse cases distinguish order effects. Raw exact orthogonal ABS, raw current kernel-and-dual, RREF, experimental singleton and accounted M compare checked original-coordinate affine outputs or contradiction certificates. For nonempty sets the harness checks particular membership, every null direction, and independent kernel rank. The three timed retained iterations per fixture rotate method order after an untimed correctness run. Orthogonal extraction is measured separately; current and RREF already own representations. Current computes optional redundant-row combinations that the others do not return. The singleton variant omits them only on a compatible saturated prefix.

| 100%-nonzero fixture                | Exact rank | Orthogonal ABS |   RREF |  Raw C | Accounted M | Raw singleton |
| ----------------------------------- | ---------: | -------------: | -----: | -----: | ----------: | ------------: |
| 16×8 tall, ascending                |          8 |           7.84 |  10.40 |   9.18 |      272.51 |          4.45 |
| Same tall fixture, reverse          |          8 |           5.91 |   5.27 |   6.65 |      258.73 |          3.00 |
| 17×8 high coefficient, inconsistent |          8 |          24.95 |  24.64 |  25.24 |      339.66 |         13.89 |
| 16×8 rectangular and nonunique      |          4 |           4.15 |   0.93 |   1.32 |      161.14 |          1.48 |
| 25×16 near-full, inconsistent       |         15 |         275.11 | 115.70 | 110.21 |     1992.14 |        106.53 |
| 32×24 tall, full                    |         24 |         805.65 | 795.95 | 784.42 |     7318.18 |        523.07 |

Times are median insertion ms. In the last fixture, orthogonal ABS unreduced peak width was 2,258 bits versus 858 bits for RREF and current. Ten of twelve exact cases completed within the 85-second panel limit. No exact timings are available for the 24×32 rank-20 and 25×16 rank-13 held-out cases. Native v0.5.0 local numerical measurements cover all 12 generated cases and the four original controls, ten calls each, separately recording solve, stateless check, and nearby certification. They use system LAPACK/BLAS and single-thread flags. Different source and contract prohibit combining these with frozen final-build numbers.

Rank alone does not predict latency. The same rank and density with reversed row order changed timings, and full-rank singleton work only amortizes after enough compatible tail rows. Replacing the existing representation remains unsupported by these measurements. The evidence favors the narrow scoped optimization subject to identical requested outputs, retained accounting, and independent checking for mismatching rows.

## Reproduce

Build the exact Concept Map checkout using its pinned dependencies. Retrieve the four upstream NPZ files from the frozen ref under the campaign path listed above, then place them beside `frozen.py`. `frozen-selection.json` records exact download identity and `frozen.py` rejects mismatches. Retained raw samples are `panel.jsonl`, `frozen-exact-results.jsonl`, and `native-results.txt`. Run `ABS_CONCEPT=/path/to/concept-map bash reproduce.sh`. Optional `ABS_NATIVE` runs the unchanged v0.5.0 adapter built with `native.c` and the prior comparison's documented commands. This archive omits upstream binary inputs, rebuilt objects and duplicate generated arrays.

## Retained evidence

[experiment.tar.gz](experiment.tar.gz) contains the 15 reproducible scripts, manifests, environment details and raw observations for this extension. SHA-256: `b012a25af50b67b4b45deb91bcf5d55cd13c5f8c5fc9dfc7408f299f831a69d5`.

The [first comparison and its matrix index](../README.md) remain available. Rows in the frozen inputs and newly generated panel have distinct identities and execution contracts.
