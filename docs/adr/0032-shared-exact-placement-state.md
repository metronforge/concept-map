# ADR 0032: one exact placement state per axis and branch

Status: proposed (for the author's review; not implemented).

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

## Decision (proposed)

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
4. **Integer feasibility is decided exactly where it can be.** No integer
   solution of the equalities is a grid contradiction with an integer
   certificate; otherwise rounding happens in lattice coordinates.
5. **Engine choices are branches and objectives.** Separation order comes
   from a feasible point of the source model; the engine drawing is an
   objective and a first branch, never a source fact.
6. **Specialised paths stay.** Difference-only components keep the graph
   solver and min-cost-flow objectives; their outputs are checked against
   the original rows as today.

## Consequences

- Placement no longer depends on full classification fitting its budget.
- The ten maps of #275 and the system of #199 become regressions; a public
  monotonicity property joins the test suite.
- The joint sketch model and unused modules are aligned or retired in later,
  separate changes.
- A new outcome, or a flag, for certified grid contradictions needs the
  author's decision (see the report's questions).
