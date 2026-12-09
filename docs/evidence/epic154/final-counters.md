# Diagnostic work counters on real layouts

The instrumented replay uses the production sources accepted as
`782b71ae42d755cb8a265311318d968c88dcc238`, tree
`6388d21fb50b63dd4844f394368a6a7a1c8d8598`. It uses the same source-cell
construction as the [paired latency qualification](final-layout.md). Each
of the 40 cells runs one public `layout()` request in a fresh process. The
runner collects the subsequent public `check()` counters separately for
resolved drawings. The replay also emits source and drawing hashes, engine
proposal counts and public refusals. Instrumentation changes the execution
cost, so the replay discards its own timings.

## What was counted

| Stage                      | Observation                                                                                                                                                                                                                                                                                                             |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Exact envelope and proof   | Entries to the supported difference and mixed/grid preparation adapters, neutral ordered pivots, scoped affine reduction and proof verification. These entry counts are distinct from accepted publication.                                                                                                             |
| Equality                   | Calls to legacy Gaussian equality elimination, affine kernel initializations and checked variation search. A call counts an attempt, even if it finds no usable result.                                                                                                                                                 |
| Grid                       | Calls to the legacy lattice and Hermite builders, scoped equality-lattice derivation, and lattice and nearby-grid attempts. An attempt can return an already integral point without building a lattice.                                                                                                                 |
| Branch and preference      | Legacy axis-order and axis-search calls represent separate ordering and conditional solving stages. Scoped branch openings count only concrete branch attempts. Preference counters record stated-hint trials, sketch graph relation trials, scoped trials and route-triggered stated-preference retries.               |
| Objective                  | Graph minimum-cost-flow and affine simplex calls. Work inside the graph routines is outside the rational-operation counters.                                                                                                                                                                                            |
| Exact arithmetic           | Calls to the shared add, negate, multiply and divide helpers; separate GCD normalizations. Bit sizes are the largest observed **unsigned magnitude** of unreduced numerator and positive denominator entering normalization; zero has zero bits. They do not represent the largest temporary BigInt across the process. |
| Scoped resource accounting | Successful arithmetic admissions and their operation charges, with maximum declared operand and intermediate bounds. These values describe the instrumented scoped API, not operation counts for paths that do not use that budget.                                                                                     |

These are entry and operation counts, so nested rows may describe the same
computation at different levels. The hooks do not observe engine arithmetic,
untyped JS work, private BigInt operations, routing internals, every legacy
rollback, or actual heap use. A zero means the observed operation was not
entered in this replay. No production resource limit follows from these values.

## Results

All twelve plain book-map cells recorded zero at every mathematical hook.
Each of the six natural-width required-pin cells made one graph-flow call;
each of the six narrow required-pin cells made two graph-flow calls before the
existing public routing refusal. Preferred pins used seven graph-flow calls at
natural width and thirteen at 30 em, for both engines. The sketch stage tried
40, 112 and 56 graph relations respectively for book maps 1-1, 1-2 and 2-4 at
each engine and width. No shared rational helper was called by those book
variants.

The existing mixed `relations` example used the legacy exact-tick stages.
Widths are natural and 30 em. “Rational” sums add, negate, multiply and divide;
normalizations are shown separately because most are nested in these calls.

| Engine | Width   | Equality solves | Lattice / Hermite builds | Grid attempts lattice / nearby | Legacy order / axis calls | Stated trials |   Rational | Normalizations | Max raw numerator / denominator bits |
| ------ | ------- | --------------: | -----------------------: | -----------------------------: | ------------------------: | ------------: | ---------: | -------------: | -----------------------------------: |
| dagre  | natural |             610 |                    6 / 6 |                         19 / 3 |                     4 / 8 |             3 |  4,157,523 |      4,039,919 |                               19 / 5 |
| dagre  | 30      |           1,226 |                  14 / 14 |                         38 / 7 |                    8 / 16 |             6 |  8,341,120 |      8,105,729 |                               19 / 5 |
| elk    | natural |           1,162 |                    0 / 0 |                         27 / 0 |                    7 / 14 |             3 |  7,527,076 |      7,312,212 |                               19 / 5 |
| elk    | 30      |           3,392 |                    0 / 0 |                         79 / 0 |                   22 / 44 |             9 | 22,149,529 |     21,540,919 |                               19 / 5 |

There were zero entries to the exact-envelope preparation adapters, scoped
affine reduction, ordered singleton pivots, scoped lattice derivation, scoped
branch opening, scoped preference trials, independent mathematical proof replay
and scoped arithmetic admissions in this particular real-map corpus. This is
consistent with its input envelopes. The separate
[admitted public controls](e1-acceptance/README.md) exercise exact admission,
and the [state-driven counters](state-driven/README.md) report charged work for
those controls. The compatibility `check()` stage had zero hits at these
math hooks for the resolved cells. It still performed independent drawing
and hint checks.

## Reproduce

From an evidence checkout with the two runner files, prepare the accepted
production tree with the pinned lockfile and compiler.

```sh
git worktree add --detach /tmp/epic154-counter-main 782b71ae42d755cb8a265311318d968c88dcc238
(cd /tmp/epic154-counter-main && npm ci && npm run build)
node docs/evidence/epic154/final-counters.mjs /tmp/epic154-counter-main > /tmp/epic154-counters.ndjson
```

[Counter runner](final-counters.mjs) copies the compiled files into a
temporary directory and asserts that each instrumented compiled call site
matches exactly once. It creates and removes the diagnostic copy and
writes one JSON row per cell. The accepted source, build and lockfile remain
untouched.
