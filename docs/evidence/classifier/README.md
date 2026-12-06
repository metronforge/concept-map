# Exact streaming equality classification

Recommendation: **adopt later**, only if a caller needs a sequence of equality
verdicts. Keep the current elimination and its independent checker for 0.6.0.
The author decided on 30 November to adopt later and merge the report only.
No prototype is retained in this branch; a future production port still needs
a separate implementation and licence decision.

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

The measured research port was temporary and has been removed at the author’s
request. Its insertion logic corresponds to `BState` and `bs_insert` in
upstream `src/bsolver_core.c`; certified row arbitration and stream lifecycle
live in `src/bsolver.c`, and final witness checking in
`src/status_certificate.c`. The exact adaptation below describes the removed
experiment, rather than code shipped by this package. It was never imported
by `src/`.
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
orthogonal to every prior row and nonorthogonal to the new row. The temporary
independent row checker recomputed these identities from source rows and certificates, without the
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

## Special cases to take

These are exact algebraic reductions of the insertion calculus, not additional
ports or benchmark results. Distinguish equality-only graphs from the existing
mixed difference-inequality solver: connectivity cannot decide inequalities.
The existing `differences` benchmark also contains dense zero-sum rows, so it is
not a benchmark of the graph-only case. Rank-based unique/infinite claims
below assume compatibility has already been checked; a conflicting row closes
the stream first.

| Classifier piece                              | Incidence equalities and pins                                                                                                                                                                                           | Midpoint and equal-spacing stencils                                                                                                                                            | Recommendation                                                                                                                                                         |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Streaming row update                          | For `x[v] - x[u] = b`, maintain a weighted union–find and a source spanning forest. Different components add a direction; within one component compare the implied offset with `b`. A pin is an edge to a fixed origin. | With endpoints already fixed, `n*y = (n-k)*a + k*b` is one scalar division. For jointly unknown positions, overlapping stencils still require exact elimination or projection. | Prefer weighted connectivity if an equality-only streaming caller appears; prefer scalar evaluation for the current derived caller. Neither needs a general projector. |
| Projector and new-direction proof             | The row space is the graph's cut space. A component indicator is orthogonal to preceding edges and detects an edge joining components.                                                                                  | For one unconstrained row, `P = a*a^T/(a^T*a)`; its normal proves independence. Adjacent stencils are not orthogonal.                                                          | Keep component membership or the sparse normal, rather than materialising a matrix.                                                                                    |
| Redundant / contradictory proofs              | A new edge plus the forest path makes a cycle. Its signed offset sum is zero for redundancy and nonzero for contradiction. Union–find parent links alone are not source edges: keep a separate forest.                  | A duplicate scalar row is checked by cross multiplication. Overlapping general stencils need source row-combination weights, as in the prototype.                              | Prefer source cycles or scalar identities; retain general witnesses for mixed rows.                                                                                    |
| Unique / infinite status certificates         | All vertices connected to the origin gives unique coordinates. Each unanchored component contributes one independent constant-shift vector.                                                                             | A nonzero scalar coefficient gives a unique rational value. An unpinned second-difference chain has two free modes: constant and linear in the index.                          | Keep complete freedom information, rather than upstream's single null-vector nonuniqueness proof. Check source topology before assuming these ranks.                   |
| Independent candidate and certificate check   | Recompute path endpoints, signed sums and all source edge residuals; independently find components for the complete shift basis.                                                                                        | Substitute in the exact scalar equation, then independently check grid rounding. For arbitrary mixtures keep the existing final checker.                                       | Take the source-only checking principle; no floating residual policy is needed.                                                                                        |
| Formation provenance                          | Source edge ids and orientations replace dense row weights for cycles.                                                                                                                                                  | Source stencil ids and exact rational weights suffice for combinations.                                                                                                        | Take sparse provenance only when the source structure guarantees it.                                                                                                   |
| Factor witnesses, QR/SVD routing and sketches | Connectivity already supplies rank; dense factorizations add no information.                                                                                                                                            | One scalar or a fixed chain needs no numerical backend; mixed rows retain elimination.                                                                                         | Do not take these implementations.                                                                                                                                     |
| Directed rounding and nearby-system policies  | Integer offsets decide exact compatibility.                                                                                                                                                                             | Rational substitution decides compatibility before grid rounding.                                                                                                              | Out of scope for both cases.                                                                                                                                           |

For an unanchored connected component of size `s`, its projector block is
`I - 1*1^T/s`: subtracting the component mean projects onto its cut space.
For an incoming row `e[v] - e[u]` joining unanchored components U and V,
`g = 1[V]/|V| - 1[U]/|U|` and `g^T*g = 1/|V| + 1/|U|`.
If both endpoints are already connected, `g = 0`. Once a component is pinned,
its coordinate-space projector block is `I`; only unanchored components
contribute to `g`. A forest solution need not equal the minimum-norm solution
of projection: statuses and checked certificates agree, not the gauge choice.
These formulas explain why connectivity suffices without shipping the projector.

For a single row on three distinct unknowns, use
`a = (n-k, -n, k)` and `d = (n-k)^2 + n^2 + k^2`.
Then `P = a*a^T/d`; from an unconstrained state the correction is `rho*a/d`.
For midpoint `a = (1,-2,1)`, `d = 6`. Successive midpoint rows have dot product
`-4` when shifted by one coordinate and `1` when shifted by two: repeatedly
applying the isolated-row formula would break earlier equations. The
package compiles equal spacing on leading edges with box sizes,
`-x[i-1] + 2*x[i] - x[i+1] = s[i-1] - s[i]`, so a whole chain has
`x[i] = c + S[i] + i*g`, where `S[i]` is the sum of the sizes before `i`
and `g` is the common facing gap. Only equal sizes reduce this to
`x[i] = c + i*t`. The free modes are still a constant shift and the gap;
fixed distinct endpoints determine `c,g` and hence every position. Branching,
reordered or mixed rows need a topology check and cannot inherit this closed
form blindly.

In today's `derived-input.ts`, endpoints are substituted before solving and
derivations cannot chain. The actual input to `derive.ts` is therefore just
one coefficient `n`, not a three-variable stencil. Replacing that scalar solve
is a separate possible optimisation of existing code, not a reason to adopt
the general classifier. Lane order and containment include inequalities;
retain their path/bound checker. Only lane equalities qualify for the forest
reduction. Recommendation: **adopt later**, first comparing these smaller forms
with the existing graph and scalar paths on real callers.

## What can be computed in advance

The C implementation evaluates supplied systems numerically; it does not
supply symbolic identities for arbitrary layout topology. The formulas below
follow from its insertion calculus over exact rationals. Offline floating-point
C output could propose a table, but every entry would still need exact checking;
a symbolic or BigInt generator is simpler for these tiny coefficient patterns.

No candidate below is implemented or timed here. **Realised package savings
are 0 B and no runtime speedup** in this report-only change. The 841 B stream
and 481 B checker measurements are standalone comparison points, not removable
bytes from today's package. Operation counts below describe possible savings;
claiming gzip or millisecond savings requires implementing and measuring each
candidate, including dispatch and fallback, against an actual caller.

## Precomputation candidates

“Ship” below would mean a future separately measured change; the current
verdict is to ship no classifier code. The C code is a numerical evaluator,
not a symbolic generator. An offline harness could submit each finite
representative system to `bs_insert` and the status-certificate API to propose
results. Exact rational checks must establish the identities independently;
C output alone cannot prove them. No such harness was built for this report.

| Candidate (kind)                                                                                                  | Depends on                                                                                                          | Offline production with the C code                                                                                                                               | Independent check                                                                                                     | Size/speed it would save                                                                                                               | Verdict                                                  |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Midpoint normal `(1,-2,1)`, squared norm `6`, projector `a*a^T/6` (constant/closed form)                          | Map-independent for three distinct variables                                                                        | Feed the single row to `bs_insert` with `beta=a[j]` to propose projector column `j`; derive integer outer product exactly                                        | Verify `P*P=P`, `P*a=a` and symmetry in rationals                                                                     | Avoid general dot products for an isolated row; a 3-by-3 table adds bytes to today's scalar caller. No measured saving                 | Not needed: keep scalar interpolation                    |
| `k` of `n` equal parts, `a=(n-k,-n,k)`, `d=(n-k)^2+n^2+k^2`, `y=((n-k)*u+k*v)/n` (closed form/generated code)     | Formula is map-independent; `k,n`, endpoints and aliasing are map-dependent                                         | Evaluate a chosen finite catalogue of stencils with C as a cross-check, then emit the exact formula from a rational generator; C cannot enumerate arbitrary `n`  | Exact substitution before rounding, negative-tie checks and duplicate-variable handling                               | Could remove scalar elimination and proof allocation; dispatch/checking cost unmeasured. No finite table covers every safe-integer `n` | Revisit formula only; no table or C build dependency     |
| Second-difference chain modes `1,i` and endpoint interpolation (closed form)                                      | Map-independent for a chain template; length, order, pins and mixed constraints are map-dependent                   | Run representative chain matrices through C to propose rank/kernel; derive recurrence symbolically for arbitrary length                                          | Substitute both modes; prove completeness from the recurrence; validate topology and distinct endpoint pins           | O(v) evaluation instead of generic elimination for recognised chains; recognition bytes and actual time unmeasured                     | Revisit for repeated spacing groups                      |
| Incidence projector `I-1*1^T/s` and pinned block `I` (closed form)                                                | Shape is map-independent; component membership, sizes and pins are map-dependent                                    | Use C on representative connected components to cross-check the component-mean identity; do not enumerate graphs                                                 | Symmetry, idempotence, row preservation and annihilation of component indicators                                      | Avoid dense projection/storage; weighted connectivity replaces it. No measured package delta                                           | Not needed as a shipped matrix; revisit weighted forests |
| Signed cycle and component-shift certificate templates (certificate shape)                                        | Template is map-independent; source paths, orientations, offsets and components are map-dependent                   | Ask C for inconsistent/infinite witnesses on small cycles/components; extract the exact source identities rather than numerical witness values                   | Independently check source edge incidence, signed offset sum and complete component basis                             | Sparse paths replace dense row weights; proof extraction still costs up to O(v). Bytes/time unmeasured                                 | Revisit with an equality-only streaming caller           |
| Hadamard minor bounds and algorithm intermediate bounds (bound)                                                   | Map-independent only for a fixed dimension/coefficient/RHS envelope and algorithm; actual envelope is map-dependent | C can explore extremal cases and suggest an envelope, but cannot establish a universal bound; produce the bound with exact integer/symbolic arithmetic           | Prove bounds for every producer/checker operation, then check guarded boundary cases against BigInt                   | Might avoid BigInt within a proved envelope; guards and fallback add bytes. Final-answer bounds alone save nothing safely              | Not needed now: retain BigInt                            |
| `u=DBL_EPSILON/2`, `gamma=(3*ell+2)*u/(1-(3*ell+2)*u)`, `ceil(sqrt(n))`, underflow term (configuration constants) | Fixed by floating-point ABI, operation count and dimensions; row magnitudes and residuals remain map-dependent      | Evaluate `fg_sketch_formation_eps` / `fg_row_norm_upper_from_max` in `src/formation_guard.c` once per declared configuration, retaining upward rounding          | Recompute interval bounds under the same ABI and rounding policy; numerical constants are not exact-arithmetic proofs | Could hoist a few floating operations in a numerical solver. Saves 0 operations in our exact solver, which has no rounding envelope    | Not needed                                               |
| Dependence/growth/quality thresholds and orthogonality cushions (policy constants)                                | C build/policy and, for cushions, rank; not universal layout constants                                              | Read `abs_thresholds`, `abs_quality_threshold`, default operational policy and `bs_set_backend_orth_bound`; values are declared policy or numerical error bounds | Match headers/build and policy validation; never use them to infer exact zero                                         | No exact-solver size or speed saving; importing them would change status semantics                                                     | Not needed; keep outside the package                     |

## When precomputation would pay off

For the stated-relation work planned for 0.6.0, the useful structure would be
in relation templates, not in a map's coordinates. These are conditional
opportunities, not new commitments to support every pattern in that release.

- **Grids:** a rectangular template has repeated horizontal and vertical
  incidence rows. Derive edge orientations, cycle-check shapes and independent
  translation modes offline. Build actual components and offsets at runtime;
  a general graph projector table would not help. Revisit only if grid groups
  become explicit and template recognition is cheaper than the existing solve.
- **Symmetric layouts:** a pair mirrored about a known centre uses the midpoint
  identity; repeated pairs reuse its coefficient pattern. Precompute the sparse
  equation/check template, then substitute actual centres and pins at runtime.
  Keep arbitrary coupled symmetry in exact elimination. No separate table is
  needed for today's single derived midpoint.
- **Repeated equal-spacing groups:** an ordered chain has the recurrence
  `x[i+1]-2*x[i]+x[i-1] = s[i]-s[i-1]` (zero only for equal sizes), solved by
  prefix sums of sizes plus `i*g`. Derive its two free modes and endpoint
  interpolation once, generating a formula rather than one table per group
  length. This is
  the strongest candidate if joint spacing groups become a real workload;
  validate chain membership, pins, overlaps and rounding independently.

A runtime cache of a map's factorisation is different from offline
precomputation: it depends on actual topology and coefficients. Lane order,
containment and collision gaps include inequalities and cannot use these
linear-equality templates alone. Revisit only after real repeated templates
are measured, including recognition, independent checking and fallback costs.
Until then the formulas document the opportunity; they save **0 B and no
runtime work** in the shipped package.

For example, an integer `r`-by-`r` matrix with entries bounded by `C` has
determinant magnitude at most `(sqrt(r)*C)^r`, since each row norm is at most
`sqrt(r)*C`. Cramer's rule bounds solution numerators with the corresponding
right-hand-side column bound; denominators divide a nonzero pivot minor.
For rank-deficient systems apply this to an independent square subsystem,
not to the singular full matrix. After combining duplicate variable terms,
use the actual coefficient bound, not the bound on individual input terms.

Even at `r=10, C=2`, the coefficient-only bound is `40^5 = 102400000`.
Products of two such bounds can exceed `2^53-1`; a final minor bound therefore
cannot justify safe cross products in a rational implementation. Furthermore,
the existing independent checker uses fraction-free elimination without
normalising every row, so its intermediate growth needs its own bound.
For incidence rows, unimodular minors avoid denominator growth, but path
sums still need a tick bound. For scalar interpolation, separately safe inputs
`n,k,a,b` do not imply safe products `(n-k)*a` and `k*b`; general rational
division is not exactly representable as a JavaScript number either.
A future number fast path would need guarded integer numerator/denominator
operations with fallback before any unsafe operation, in both producer and
checker, or a proved input envelope. Keep BigInt now.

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

The following commands produced the retained reports before the temporary
`experiments/classifier/` tree was removed:

```sh
node experiments/classifier/test.mjs
node experiments/classifier/measure.mjs
npx tsc --ignoreConfig --noEmit --strict --target ES2023 --module NodeNext --moduleResolution NodeNext --skipLibCheck experiments/classifier/stream.ts experiments/classifier/check-row.ts
```

Those historical experiment commands cannot run from this report-only branch.
The JSON files preserve the protocol, samples, environment and test counts;
they do not contain the removed runner or make its exact implementation
reproducible. To repeat the comparison, reconstruct the exact adaptation above
from the pinned C sources and use the recorded seed and workloads. This is a
limitation of retaining only the report, not a fresh benchmark claim.

Current repository checks, from the root after `npm ci`:

```sh
npm run verify
npm run test:browser -- --project=chromium
```

- `differential.json`: seeded test summary. 600 generated integer systems,
  each also reversed, plus fixed edge cases: 9,541 prefix status comparisons,
  both solvers' final certificates independently accepted; 7,266 row proofs
  accepted and 7,266 zeroed mutations rejected. Covers all three statuses,
  all three row verdicts, redundant/contradictory zero rows, closure, unsafe
  number rejection and BigInts beyond the safe-number range. This is a finite
  differential battery, not a proof or a full mutation score.
- `measurements.json`: one report containing the six workloads, all samples,
  environment and size results from the removed `measure.mjs`. Retain any
  reconstructed comparison separately rather than overwriting this evidence to pass checks.
- `before.json`: pre-edit elimination-only baseline from the same coordinate
  family, timing protocol and bundle settings; the recorded post-edit coordinate
  elimination columns use the same workload as that baseline.

Browser behavior is unchanged: no source, CSS, examples, recorded quality
baseline or resolved map was changed. No screenshots are needed. The final
report iteration runs the full Chromium suite as the completion gate; the removed experiment was outside
the default Vitest include.

## Decisions taken

- Use exact orthogonal normals without square-root normalization; retain full
  nullspace certificates to preserve the existing checker contract.
- Test prefix agreement and source-only row proofs; keep checker code separate.
- Measure fixed eight-variable systems and both one-shot and prefix workloads;
  report their limits instead of extrapolating to layout speed.
- Remove the temporary Apache-2.0 prototype, including its LICENSE and NOTICE,
  as requested by the author. No adapted code enters this MIT package.

## Author's decision

**Adopt later; merge the report only** (30 November). Keep current exact
elimination and its independent checker for 0.6.0. No `src/`, public API,
size-limit or published dependency changes are proposed.

Before later adoption, demonstrate a real prefix-classification caller,
compare incremental elimination and the special-case reductions against exact
projection, and measure actual relation shapes with growing variable counts.
Any production port needs a separate licence decision. No implementation or
licence question remains open for this report-only change.
