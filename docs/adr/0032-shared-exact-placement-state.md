# ADR 0032: one exact placement state per axis and branch

Status: accepted (approved by the author by merging the pull request that set
this status). Implementation follows the order in the evidence report.

## Context

The relation solver has grown separate procedures for feasibility,
variation, fixedness, contradiction, grid search, sketch optimisation and
objectives. Each rebuilds what it needs from rows: the affine decomposition
`x = p + N t` is computed twice per classification and not at all by the
fixedness and contradiction searches, which run Fourier–Motzkin on every
coordinate with equalities as inequality pairs. There is no integer lattice;
the grid is searched in a window of four values.

The checkers are sound, but completeness suffers: a system decided by its
equalities alone is reported undecided (#199), and three-node maps whose
more constrained variant is placed are refused (#275). Evidence and
measurements: `docs/evidence/solver-state/README.md`.

## Decision

1. **One state.** Per axis and branch, the solver keeps the source rows with
   provenance, the exact equality decomposition `p, N` with the original-row
   combination of every pivot, and, when needed, the integer lattice of the
   equalities. All operations read this state; none rebuilds it.
2. **Separate operations.** Insert or withdraw a hint group (transactional),
   find a feasible rational point, find a grid point, choose a
   representative, prove a coordinate fixed, prove a contradiction, classify.
   Placement uses only the grid point and the representative.
3. **Work in the parameters.** Feasibility, fixedness and contradiction
   project inequalities into `t` (or the integer parameters `z`); certificates
   are mapped back to original rows and checked by the existing checkers.
4. **Solve exactly, round once.** The solver works over the rationals; the
   1/64 grid is the library's output contract, not the search space. One
   operation, `quantize`, rounds a rational point to the grid with a proved
   error bound against the drawing tolerance, choosing the rounding in
   lattice coordinates; placement fails on the grid only when no rounding
   stays within tolerance.
5. **Engine choices are branches and objectives.** The representative
   minimises the L1 distance in ticks to the engine drawing over the
   rationals, in `x` (not in kernel coordinates). Per axis, at most two
   separation orders are tried: the engine's, then one read from a feasible
   point of the source model; the engine drawing is never a source fact.
6. **Spaces are types.** Branded types for drawing units, ticks, half-ticks
   and rationals; explicit types with pure functions for the affine state,
   the lattice and certificates. Every change of space goes through one
   small module, which with `rational.ts` forms the trusted kernel shared by
   solver and checkers. No runtime number class.
7. **Specialised paths stay.** Difference-only components keep the graph
   solver and min-cost-flow objectives; their outputs are checked against
   the original rows as today.

## Consequences

- Placement no longer depends on full classification fitting its budget.
- The ten maps of #275 and the system of #199 become regressions; a public
  monotonicity property joins the test suite.
- The joint sketch model and unused modules are aligned or retired in later,
  separate changes.
- The public form of a grid refusal is fixed after measuring how often a
  rational solution has no grid point within tolerance.
