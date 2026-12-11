# ADR 0032: one exact placement state per axis and branch

Status: accepted with the author's amendments of 7 Dec 2026 (approved by
merging the pull request that set this status). Implemented in #367 for
stated relations, same-rank groups and required pins; the preferred-pin
sketch stage is not on the state yet.

[ADR 0034](0034-one-placement-component.md) makes this record the target
again, after ADR 0033 had superseded it as the integration contract.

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
measurements: [solver-state evidence](https://github.com/metronforge/concept-map/blob/022bff7/docs/evidence/solver-state/README.md).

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
   operation, `quantize`, rounds a rational point to the grid; the existing
   independent checker then checks the grid point against the drawing
   tolerance. No error bound is proved in advance: each result is checked.
   A failed check refuses the placement with its reason; a search over the
   integer lattice is added only if measurements show it is needed.
5. **Engine choices are branches and objectives.** The representative
   minimises the L1 distance in ticks to the engine drawing over the
   rationals, in `x` (not in kernel coordinates). Per axis, the engine's
   order first; then the order read from the feasible point of the source
   model nearest the engine drawing; if that order leaves no room, the order
   with every free box after the pinned ones, which is always solvable (free
   boxes are bounded only from below, pinned pairs are not separated). At
   most three orders, deterministic. A refusal lists the orders tried. The
   engine drawing is never a source fact. The third order is temporary: once
   the exact simplex is in place, the second order is read from the feasible
   point nearest the engine drawing in L1, and the third stays as a
   safeguard. (Amended 7 Dec 2026, after the fix for a required pin near the
   edge, #298.)
6. **Spaces are types.** Branded types for drawing units, ticks, half-ticks
   and rationals; explicit types with pure functions for the affine state,
   the lattice and certificates. Every change of space goes through one
   small module, which with `rational.ts` forms the trusted kernel shared by
   solver and checkers. No runtime number class.
7. **Specialised paths stay.** Difference-only components keep the graph
   solver and min-cost-flow objectives; their outputs are checked against
   the original rows as today.
8. **Withdrawal is a stack.** A hint group is inserted tentatively and
   committed or rolled back; only the most recently inserted group can be
   withdrawn, by restoring a checkpoint. Withdrawing an arbitrary group
   rebuilds the state from the remaining rows.
9. **Inequalities by exact simplex.** Feasibility, fixedness, contradiction
   and the L1 representative of mixed systems use an exact simplex over the
   rationals in the parameters; a Farkas certificate is read from the final
   basis and checked by the existing checkers. Fourier–Motzkin is not used on
   the main path.
10. **Rounding without a lattice.** Until measurements decide on an integer
    lattice (Hermite or Smith normal form), `quantize` rounds the rational
    point, checks it, and on failure refuses with the reason. The refusal
    rate is the measurement that decides the lattice.
11. **Certificates change.** The public certificate types change in 0.7.0;
    their form is frozen in 0.9.0.
12. **The equality decomposition is chosen by measurement.** The author's
    insertion scheme (unnormalised orthogonal normals with source-row
    weights) and Gaussian elimination are compared on the transactional
    workload in #152; the faster one with equal certificates is used.

## Consequences

- Placement no longer depends on full classification fitting its budget.
- The ten maps of #275 and the system of #199 become regressions; a public
  monotonicity property joins the test suite.
- The joint sketch model and unused modules are aligned or retired in later,
  separate changes.
- The public form of a grid refusal is fixed after measuring how often a
  rational solution has no grid point within tolerance.
