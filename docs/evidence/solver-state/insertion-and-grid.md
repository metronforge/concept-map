# Equality decomposition and grid rounding: measurements

Report for #152, recorded 7 Dec 2026 on `main` after #296. It answers the two
questions the solver design left to measurement: which method maintains the
exact equality decomposition, and whether an integer lattice is needed to
place points on the 1/64 grid. Scripts and raw data are kept in the author's
private research archive; this file keeps the findings.

## Methods compared

- **A — orthogonal-normal insertion** (the author's insertion calculus, as in
  `docs/evidence/classifier/README.md`): unnormalised mutually orthogonal
  normals with source-row weights; `x += ρ g/(gᵀg)`. It keeps no kernel basis;
  "is coordinate c fixed" is answered by projecting `e_c`.
- **B — kernel-and-dual insertion** (`src/layout/relations/affine-state.ts`):
  keeps `p`, a kernel basis `N` and a dual vector per accepted row; a new row
  with `q = aᵀN ≠ 0` pivots one kernel column out. This is a different update
  from A: it is oblique, not orthogonal, and maintains `N` directly.
- **C — Gaussian elimination** (`solveLinearEqualities`) rerun on every prefix.

## Workload

Every equality system the solver received while laying out the book maps
(as required sketches), the examples, and every reduced `between k/n` map with
n ≤ 64, on both engines: 58 553 calls, 21 061 distinct systems. All example
systems and every tenth generated one were replayed (2 928 systems), plus 20
generated stress systems with 10–40 variables and up to 52 rows (equal
spacing, `between` stencils with ratios up to 9/10, random sparse rows with
coefficients in −3…3). Each row is inserted as a tentative group; after each
insertion every coordinate is asked whether it is fixed; a contradictory row
is rolled back to the previous snapshot.

Real systems are small: at most 11 rows and 7 variables.

## Results

|                                        | A orthogonal | B kernel and dual | C elimination per prefix |
| -------------------------------------- | -----------: | ----------------: | -----------------------: |
| insertion only, ms                     |        1 832 |               316 |                        — |
| insertion + fixedness queries, ms      |       10 681 |               327 |                    1 432 |
| largest numerator or denominator, bits |           78 |                31 |                       31 |

- 17 319 insertion steps, 2 594 contradictions, 40 redundant rows.
- **Agreement:** the three methods give the same status at every step and the
  same set of fixed coordinates; every contradiction combination of A and B
  reproduces the rejected row from the source rows when checked independently.
- On the real systems the differences are below a millisecond per map; they
  matter only for larger systems.

**Finding 1.** For the transactional workload of the solver design, B is about
six times faster than A for insertion alone and about thirty times faster with
the fixedness queries the solver needs, and its numbers stay smaller. A's
strength (no kernel kept, orthogonal minimum-norm updates) is not what this
workload asks for: the solver needs `N` and per-coordinate questions after
every group. C is correct but redoes all work for every prefix.

**Recommendation 1.** Keep B as the decomposition of the exact state. A is not
used by the package. The description of B in `affine-state.ts` should not call
it the author's insertion scheme.

## Grid rounding without a lattice

The grid search looks at floor − 1 … ceil + 1 of each coordinate around a
rational point. Final outcome of `layout(map, engine, { strict: true })` on
every reduced `between k/n` map with n ≤ 64 (1 259 maps per engine):

| Engine | placed | refused: no grid point found | other failures |
| ------ | -----: | ---------------------------: | -------------: |
| dagre  |    374 |                   881 (70 %) |              4 |
| ELK    |    515 |                   741 (59 %) |              3 |

Refusals start at n = 7 and grow with n: the grid solutions of a `between`
stencil are spaced n apart in one coordinate, so a window of four values
misses them with probability about 1 − 4/n. Every ratio with n ≤ 6 is placed.
Among all grid searches recorded during the capture, 53 % of those for
`between` maps and 12 % of those for the examples returned no point (a later
seed or branch can still succeed).

**Finding 2.** Without a lattice, any `between` or equal-spacing hint whose
ratio has a denominator above six is refused most of the time, although
solutions exist.

**Recommendation 2.** Add the integer lattice of the equality rows to the
exact state in 0.7.0 (Hermite normal form; for a single stencil row the
extended gcd suffices), and round in lattice coordinates. If the equalities
have no integer solution, return a grid contradiction with an integer
certificate instead of "not placed".
