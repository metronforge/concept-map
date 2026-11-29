# Exact streaming equality classification

Recommendation: **adopt later**, only if a caller needs a sequence of equality
verdicts. Keep the current elimination and its independent checker for 0.6.0.
This is a research result, not an adoption or licence decision.

The exact streaming prototype agrees with elimination on 9,541 prefixes.
It helps the synthetic repeated-prefix workload at 50 and 200 rows, but does
not consistently improve a single solve. Current callers solve a whole group
in `linear-differences.ts`, or one scalar equality in `derive.ts`; neither
currently reruns elimination on every prefix. The large prefix speedup is
therefore a possible future benefit, not a measured package speedup.

## Sources read

Read-only checkout: `/tmp/affine-bundle-solver-95`, upstream commit
[`1df77461faf407320dab200d025fa846b2151502`](https://github.com/metronforge/affine-bundle-solver/tree/1df77461faf407320dab200d025fa846b2151502).
No upstream code was changed or built. Inspection covered:

- README: exact insertion calculus; operational status versus nearby proofs.
- `src/bsolver_core.c`: `BState`, `bs_insert`, sequential solve, sketches and SVD.
- `src/bsolver.c`: certified insertion, dependency arbitration, source scans,
  QR rank provenance, router branches and `abs_stream_*` lifecycle.
- `src/status_certificate.c`: unique/infinite/inconsistent witness checks.
- `src/candidate_check.c`: caller-owned candidate residual/quality checks.
- `src/formation_guard.c`: source-space provenance for compressed rows.
- All seven public headers under `include/affine_bundle/`: router, stream,
  solve, operational policy, candidate check, status certificates and certified API.
- Local `linear.ts`, `rational.ts`, `check-linear.ts`, their callers, architecture
  and ADRs, especially the exact-arithmetic and propose/check decisions.

Upstream's streaming API proposes operational classifications; its header
explicitly says these are not the strict certificate API. We do not treat a
floating-point router result or a nearby proof as evidence about exact ticks.

## Which pieces help

| Piece                                                                    | Useful here?           | Reason and experiment                                                                                                                                                               |
| ------------------------------------------------------------------------ | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Incremental `g = (I - P)a`, `rho = beta - a^T x`                         | Yes, conditionally     | Preserves accepted constraints while adding one row. Ported in exact rationals; useful for future prefix diagnostics.                                                               |
| New-direction / redundant / contradictory verdicts                       | Yes                    | Distinguishes rank growth from consistency. Ported with independently checked row witnesses; closes on first contradiction.                                                         |
| Source-derived witness objects                                           | Yes                    | Ported exact row-combination weights; a new-direction vector proves independence from every preceding row.                                                                          |
| Separate solve and check                                                 | Already present        | Existing independent final checker already verifies all three exact statuses. Reuse it as the differential certificate oracle.                                                      |
| Unique witness: selected rows, scales, permutation, packed LU, candidate | No replacement now     | Current checker proves full rank itself and substitutes coordinates. Exact factor witnesses could move work from checker to producer, but require more code and unmeasured benefit. |
| Infinite witness: candidate plus one nonzero null vector                 | Useful for status only | Proves nonuniqueness after compatibility. Existing contract additionally checks a complete independent nullspace basis; retain that stronger output in the prototype.               |
| Inconsistent witness: left-null vector with nonzero right product        | Already present        | Same exact identity as the current contradiction witness; no stronger final claim.                                                                                                  |
| Formation guard's source provenance                                      | Principle only         | Exact row weights replace rounding-error budgets; no compressed or sketched rows are used.                                                                                          |
| QR/SVD/LU routing, sketches, BLAS, OpenMP                                | No                     | Dense numerical machinery solves a different scaling problem; small exact systems need no backend.                                                                                  |
| Directed rounding, nearby radii, ambiguity bands and deferred rows       | Out of scope           | Exact rational zero decides dependency and compatibility; measurement uncertainty remains in the quality report.                                                                    |
| Full C port or WASM build                                                | No                     | Explicitly excluded by the author; numerical statuses would not satisfy the exact contract. No WASM size claim is made.                                                             |

## Exact adaptation

The research port is in `experiments/classifier/`, never imported by `src/`.
It shares the package's reduced BigInt-rational arithmetic. Integer inputs must
be safe JS integers or BigInts; direct rational inputs must have positive
nonzero denominators. It does not convert coefficients to floating point.

Keep unnormalised mutually orthogonal normals `q`, rather than unit vectors:
`g = a - sum(q * (q^T a)/(q^T q))`. No square roots are needed. If `g != 0`,
update `x += rho * g/(g^T g)`; previous equations remain satisfied because
`g` is orthogonal to their normals. If `g = 0`, exact `rho = 0` means redundant,
otherwise contradictory. Empty systems and zero columns are supported.

Each normal retains its exact combination of original rows. A dependent row
returns weights `w` with nonzero last weight, `w^T A = 0`, and either
`w^T b = 0` or `w^T b != 0`. A new-direction certificate returns a vector
orthogonal to every prior row and nonorthogonal to the new row. `check-row.ts`
recomputes these identities from source rows and certificates, without the
stream's normals, solution, rank or verdict history.

`result()` returns the current exact particular solution, a complete kernel
basis, or a contradiction witness. Coordinates and basis vectors may differ
from elimination's free-variable convention. Agreement means identical status
and independently valid certificates, not identical witness arrays. After
closure no further row is judged; tests pad the prefix contradiction witness
with zeros when checking a longer source prefix.

Arithmetic work per insertion is O(n*r) for the projection, plus O(m*r) for
explicit provenance weights at prefix length m and rank r. Stored normals and
provenance take O(n*r + m*r) rational cells. This is not upstream's O(n*r)
uncertified stream memory claim. BigInt bit growth and gcd costs are additional;
returning a complete basis at each prefix also costs work. No claim of bounded
latency, hardened hostile-input handling or production readiness is made.

## Measurements

All times are milliseconds, on the machine recorded in `measurements.json`.
One warmup, five timed runs, median; Node v24.12.0, Linux x64, Intel Core Ultra
9 185H. Inputs are prebuilt. Both algorithms return final certificates; their
independent verification is outside the timer. Stream timings include row
certificate construction. Prefix timings request a full result after every row.

Eight variables are held fixed as relation count grows: a small, tall equality
system. `coordinate` cycles through eight coordinate equalities (rank 8).
`differences` starts with seven adjacent differences and adds dense redundant
zero-sum rows (rank 7). Both are compatible with x[j] = j. These are synthetic
workloads, not measured layouts or a general solver benchmark. Early conflict,
growing variable counts and dense high-rank BigInt growth are not timed.

| Family      | Relations | Batch elimination | Batch stream | Prefix elimination | Prefix stream |
| ----------- | --------: | ----------------: | -----------: | -----------------: | ------------: |
| coordinate  |        10 |             0.277 |        0.815 |              0.673 |         2.510 |
| coordinate  |        50 |             1.330 |        1.648 |              7.640 |         1.922 |
| coordinate  |       200 |             7.686 |       13.200 |            263.948 |        13.424 |
| differences |        10 |             0.198 |        1.190 |              0.818 |         2.790 |
| differences |        50 |             1.492 |        1.763 |             25.805 |         9.455 |
| differences |       200 |            20.090 |       14.606 |           1236.842 |        47.048 |

Standalone minified ESM, Rolldown 1.3.2, gzip level 9: elimination **916 B**,
stream **841 B**, independent row checker **481 B**. Each includes the rational
helpers it uses; these are standalone sizes, not additive package deltas. The
stream excludes the final checker; both solvers use the existing final checker
in testing. No public entry, package budget or dependency changes.

Before edits, no prototype or differential checks existed. The existing solver
was 916 B gzip; coordinate batch medians for 10/50/200 rows were
0.194/0.867/7.629 ms, prefix medians 0.497/5.695/267.569 ms (`before.json`).
The post-edit solver size is still 916 B. Timing variation is visible in the
raw samples and is not a regression finding: production source is unchanged.

## Verification and reproduction

From the repository root after `npm ci`:

```sh
node experiments/classifier/test.mjs
node experiments/classifier/measure.mjs
npx tsc --ignoreConfig --noEmit --strict --target ES2023 --module NodeNext --moduleResolution NodeNext --skipLibCheck experiments/classifier/stream.ts experiments/classifier/check-row.ts
npm run verify
```

- `differential.json`: seeded test summary. 600 generated integer systems,
  each also reversed, plus fixed edge cases: 9,541 prefix status comparisons,
  both solvers' final certificates independently accepted; 7,266 row proofs
  accepted and 7,266 zeroed mutations rejected. Covers all three statuses,
  all three row verdicts, redundant/contradictory zero rows, closure, unsafe
  number rejection and BigInts beyond the safe-number range. This is a finite
  differential battery, not a proof or a full mutation score.
- `measurements.json`: one report containing the six workloads, all samples,
  environment and size results from `measure.mjs`. Reproduce to stdout; retain
  a new run separately rather than overwriting this evidence to pass checks.
- `before.json`: pre-edit elimination-only baseline from the same coordinate
  family, timing protocol and bundle settings; the checked-in measurement
  runner reproduces that baseline as its coordinate elimination columns.

Browser behavior is unchanged: no source, CSS, examples, recorded quality
baseline or resolved map was changed. No browser spec or screenshots are needed
for this research iteration. The experiment is outside the default Vitest
include, so its test and TypeScript commands must be run explicitly above.

## Decisions taken

- Use exact orthogonal normals without square-root normalization; retain full
  nullspace certificates to preserve the existing checker contract.
- Test prefix agreement and source-only row proofs; keep checker code separate.
- Measure fixed eight-variable systems and both one-shot and prefix workloads;
  report their limits instead of extrapolating to layout speed.
- Keep the adapted prototype Apache-2.0, with upstream LICENSE and NOTICE;
  package MIT licensing and published contents are unchanged. Adoption and any
  relicensing remain the author's decision.

## Decision for the author

Choose **adopt later** (recommended), **adopt in 0.6.0**, or **not at all**.
Later adoption should first demonstrate a real prefix-classification caller,
compare incremental elimination against this exact projection, and measure
actual relation shapes with growing variable counts. A production move also
needs the author's licence decision. The experiment does not authorize either.
