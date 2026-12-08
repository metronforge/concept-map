# Accepted affine resource envelope

Package N (#326). Measurements used accepted M
`2fb9ba9d317d2603ea1d71ce3f8c104c830c16f0`, tree
`a8a8bf37c60d4e9e46e9dd1106457d7b80f9ebda`, and accepted B
`85a4f633da2b9b8e70e391a92274e86e38421a03`. The candidate adds only
qualification evidence and replay. It does not change the accepted
representation or attach it to a production path.

## Controlled fixtures

The [replay](resource-envelope.mjs) builds independently ranked
original-coordinate fixtures. Dense rows have an `I + J` leading minor
of size `r`, with determinant `r + 1`. Forests use one unit-difference
equality per edge, with one free coordinate per component. The growth
fixture pins the last coordinate to 1 and applies
`x_i = 257*x_(i+1) + 1`, making its true rank and exact output growth
available independently of the producer. Each point is checked by
clearing denominators and substituting into every original row. Point
production does not by itself establish reusable proof authority.

Each run creates a new invocation and scope-bound view, then solves
twice on the same view. The first solve is projection-cold. The second
solve reuses only the issued view's projection, keeps the same
candidate and still pays for its new tableau work. Reduction cost is
outside either solve column. Five fresh invocations agreed on
deterministic results and counters in every fixture. The run used Node
24.22.3, Linux x64, Intel Xeon Platinum 8573C, four CPUs of cgroup quota
and a 16 GiB memory limit, with concurrent cloud activities. Its
whole-process maximum RSS was 59,688 KiB. RSS includes Node, fixtures,
allocator and garbage collection. Logical slots measure B's committed
allowance and cannot be interpreted as heap bytes. Stage milliseconds
are illustrative medians, not controlled latency or speedup estimates.

| Fixture (dimension/rank) | Reduction work / arithmetic / charged slots | Cold work / arithmetic / charged slots | Repeat work / arithmetic / charged slots | Peak committed slots | Median reduce / cold / repeat, ms |
| ------------------------ | ------------------------------------------: | -------------------------------------: | ---------------------------------------: | -------------------: | --------------------------------: |
| Dense 4/0                |                                 0 / 0 / 154 |                       2551 / 453 / 509 |                         2008 / 361 / 497 |                  496 |               0.21 / 12.17 / 9.39 |
| Dense 8/2                |                           4057 / 648 / 1142 |                       4433 / 775 / 681 |                         2984 / 535 / 665 |                  950 |             19.37 / 16.19 / 11.50 |
| Dense 8/6                |                          9529 / 1464 / 2446 |                       2117 / 355 / 385 |                         1472 / 251 / 377 |                  818 |               33.88 / 8.60 / 5.77 |
| Dense 16/8               |                        42069 / 6528 / 11002 |                      8475 / 1401 / 877 |                         4664 / 805 / 857 |                 2900 |            152.44 / 30.14 / 16.97 |
| Dense 24/12              |                      125502 / 19488 / 33778 |                    16107 / 2621 / 1221 |                       7908 / 1345 / 1193 |                 6264 |            427.53 / 56.76 / 29.74 |
| Sparse chain 16/15       |                       81880 / 14220 / 19104 |                         236 / 37 / 131 |                           236 / 37 / 131 |                 2905 |              351.98 / 1.44 / 1.50 |
| Disconnected pairs 16/8  |                        29492 / 4896 / 10998 |                       1748 / 296 / 271 |                         1748 / 296 / 271 |                 2898 |              127.90 / 9.07 / 9.84 |
| Growth 8/8               |                         15933 / 2112 / 3094 |                             4 / 0 / 63 |                               4 / 0 / 63 |                  818 |               67.01 / 0.16 / 0.03 |

The independently counted projection arithmetic for `m` projected
inequalities is `m * ((d - r) * (2d + 1) + 2d + 2)`. The measured
cold-minus-repeat arithmetic matched this formula, including a saving
of 1,276 logical operations at dense 24/12. In equality-only forests
there is no inequality projection to save. Disconnected 16/8 uses
fewer arithmetic operations than dense 16/8 at almost the same peak
commitment. Input sparsity alone does not make the accepted affine
storage sparse. Its reduction charges `6 * (d + 1)^2` retained slots
before the per-row scratch allowance.

## Adversarial and specialist limits

- Growth at dimension 8 produced a 57-bit numerator from small input
  rows. Capping bit admission at 32 returned `exhausted: bits` after
  493 arithmetic charges and 1,474 charged slots, at 818 peak slots.
  This is a resource limit, with no exclusion claim.
- Dense 8/2 with 512 available slots returned `exhausted: storage`
  with 494 charged slots and 490 peak commitment. Releases clear live
  storage and preserve cumulative charges, including past failure.
- A residual OR with two feasible alternatives remained unsupported by
  the affine feasibility producer. It never became a conjunction or a
  global contradiction.
- For the two sparse forests, a component label per variable is enough
  to describe all zero-offset equality witnesses: independently
  choosing a component parameter and copying it to each member
  satisfies every edge; conversely an edge equality propagates along
  a path. This accounts for 16 labels plus 1 or 8 parameters without
  a dense kernel. The existing exact-tick graph rejects the
  unanchored input. With one explicit zero anchor, the graph proposals
  satisfy the original rows, using 17 vertices including origin and
  32 or 18 directed edges. The respective outcomes are determined and
  underdetermined. Adding that anchor fixes one component parameter and
  therefore cannot be presented as a complete unanchored
  representation. Graph counts are structural, without B-equivalent
  budget charges. These fixtures establish neither sparse solver
  superiority nor coverage for dependent mixed inequalities,
  cross-component OR, arbitrary rational coefficients or the full
  unanchored graph scope.

The measured envelope is the exact bounded fixtures above, not a safe
maximum dimension, general memory estimate or production admission
gate. A later end-to-end campaign must measure compiled source models.
No source compiler or production integration was run for this evidence.

## Package and loading gates

All 14 existing gzip budgets passed. The layout port was 28,672 of
28,819 bytes, stated relations 40,184 of 41,073, and root API 18,361
of 18,448. The narrowest remaining budget was 36 bytes for standalone
node-text containment. Existing no-hint lazy-loading and slow
dependency-boundary tests passed. Dynamic no-hint, invalid and hand
maps continue to skip the lazy same-rank stage. The static accepted M
boundary also disallows production imports of the isolated affine
producer. These checks do not qualify a future production import.

## Reproduce

Run from the repository root with the pinned dependencies installed.
The output files are raw measurement artifacts and stay untracked.

```sh
npm run build
mkdir -p .cache/epic154-n
node docs/evidence/epic154/resource-envelope.mjs 5 "$(git rev-parse HEAD)" > .cache/epic154-n/envelope.json
npm run --silent size -- --json > .cache/epic154-n/size.json
npx vitest run test/unit/layout/same-rank-lazy.test.ts
npx vitest run --config vitest.slow.config.ts test/unit/layout/math/boundary.slow.test.ts
```
