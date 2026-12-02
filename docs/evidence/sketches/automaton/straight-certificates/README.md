# Can straight-arrow equalities certify the bend ceiling?

This experiment adds fixed-port equalities to the recovered joint relation
system for each of the 92 map × engine × width cases. It changes no production
layout. The checked feasibility or positive-cycle certificate concerns those
equalities, not the total number of routed bends.

## What is tested

Select every non-loop, axis-aligned arrow with zero bends in the existing
reserved drawing. Preserve its orientation. For its transverse coordinate,
use endpoint offsets from the natural engine start, repaired by `jointPorts`
just as in production. If the source and destination offsets are `a` and `b`,
add `coordinate[to] - coordinate[from] = a - b`. Keep all recovered orders,
required pins and lane bounds. Preferred pins remain objective terms; they
are not converted into required coordinates.

A port difference outside the solver's 1/64 grid is marked unsupported.
Only floating-point roundoff within 1e-7 drawing units is removed before
normalization. Such a row has a checked certificate for its supported subset,
but feasibility gives no verdict for the complete chosen arrow set. An
infeasible supported subset already proves the full set impossible, so that
positive prediction can still be compared. Unsupported arrows are listed,
never silently rounded onto the grid.

Solve the augmented system with `solveRelations` and independently verify
it with `checkRelations`. A contradiction report includes the positive cycle,
its sum and each referenced equality, order, anchor or separation bound. For
a feasible system, route the solver's witness through `routeJointSketch` with
the original engine ports and production constraints. Count its bends using
the production bend counter and list each constrained arrow that bends.
This witness is a feasibility diagnostic, not an optimized or accepted
candidate: no pin-distance objective, safety acceptance or selection is run
on this alternative drawing.

The numerical predicate predicts a bend-limit rejection when the chosen
complete equality set is infeasible. Compare it only in natural-size cases
that reached the ceiling in the recorded automaton. Earlier rejections have
no ceiling verdict, and 39 em cases have no ceiling. Their mapping is
`not expressible`. A matching numerical verdict is not a proof of the budget.

## Results

| Engine | Width   | Rows | Checked certificates | Agrees | Disagrees | Not expressible | Infeasible systems | Feasible witnesses routed |
| ------ | ------- | ---: | -------------------: | -----: | --------: | --------------: | -----------------: | ------------------------: |
| ELK    | natural |   23 |                   23 |      2 |         1 |              20 |                  3 |                        20 |
| ELK    | 39 em   |   23 |                   23 |      0 |         0 |              23 |                  1 |                        22 |
| dagre  | natural |   23 |                   23 |      5 |         1 |              17 |                 13 |                         9 |
| dagre  | 39 em   |   23 |                   23 |      0 |         0 |              23 |                 14 |                         8 |
| Total  |         |   92 |                   92 |      7 |         2 |              83 |                 31 |                        59 |

Of 18 natural-size cases reaching the ceiling, nine support a decisive
numerical prediction: five correctly predict rejection, two correctly
predict no rejection, and two disagree. Nine have feasible supported subsets
with off-grid arrows whose full-set feasibility is unresolved. The other
74 cases either stop before the ceiling or use 39 em, where no ceiling exists.
Twenty-eight cases overall have at least one unsupported arrow.

All 31 positive cycles and 61 feasible placements pass the independent
checker. Routing returns a complete result for 59 feasible witnesses; dagre
map 4-3 returns no complete route at either width. Five complete diagnostic
routes bend at least one constrained arrow (six arrows in total). Thirty
complete routes exceed the existing bend count. These include cases outside
the ceiling guard and partial sets; the reports preserve that distinction.

**Proof mapping:** agrees 0, disagrees 0, not expressible 92. Neither a
feasible witness nor a contradiction for this particular set proves the
actual acceptance condition on total bends.

## Why the certificate is narrower than acceptance

The original engine ports supply the router's starting offsets, but the
router can turn stale sides and reorder shared slots after placement.
Obstacles and channel sharing can add turns even when transverse endpoints
align. Conversely, infeasibility of this chosen set says nothing about
another choice of straight arrows. The ceiling limits the sum of all bends:
preserving every formerly straight arrow neither bounds turns on other
arrows nor permits exchanging one formerly straight arrow for improvements
elsewhere. Self-loops and non-axis-aligned arrows need other models.

An infeasibility cycle names exactly the bounds involved. It must not be
described as preferred pins forcing bends: those pins are soft objective
terms in this system. No Farkas certificate is needed for the expressible
subset because these are difference equalities and a checked positive cycle
already proves their inconsistency.

## Concrete counterexamples

For [dagre map 4-4 at natural size](dagre/4-4-natural.json), both fixed-port
equalities are expressible and their joint system has a checked feasible
solution. Routing nevertheless bends `retry_outcome`; only one of the two
constrained arrows remains straight. The total becomes 28 bends against 13
in the existing drawing. This case stops at crossing safety in the original
automaton, so its numerical ceiling mapping is not expressible. It still
refutes the implication that feasible alignment guarantees straight routing.

For [dagre map 2-2 at natural size](dagre/2-2-natural.json), all six chosen
straight arrows remain straight after routing the checked witness. Total
bends still increase from 6 to 10. Other arrows consume the extra turns.
This case originally stops at crossing regression. It demonstrates why even
preserving the whole chosen set does not enforce the total bend budget.

For [ELK map 3-2 at natural size](elk/3-2-natural.json), all three equalities
are expressible and feasible, yet the original optimum ends at the bend
ceiling. The numerical prediction disagrees. Routing the feasibility witness
happens to retain all three straight arrows and match the existing four
bends. This alternative has no checked objective or acceptance claim; it
does not prove that an acceptable improving solution exists.

For [dagre map 2-4 at natural size](dagre/2-4-natural.json), the supported
subset alone is contradictory, so adding its two unsupported equalities
cannot make the full set feasible. The original automaton nevertheless
selects the joint drawing. This is the other numerical disagreement and
shows why insisting on this specific straight-arrow set would reject an
accepted drawing. The positive cycle is valid; its proposed implication for
the ceiling is wrong.

## Reports and reproduction

- [ELK, natural](elk-natural.md)
- [ELK, 39 em](elk-39.md)
- [dagre, natural](dagre-natural.md)
- [dagre, 39 em](dagre-39.md)
- [Machine-readable counts](summary.json)

Each table links one JSON report per map. All evidence files have at most
500 lines. Reports separate the numerical `verdict` from `proofStatus`, which
is not expressible for every case. Rerun outside recorded evidence:

```sh
npm run build
node scripts/sketches/map-straight-certificates.mjs /tmp/sketch-straight-certificates
```

The replay checks every solver certificate before routing and records the
same terminal keys as the dual mapping. Server font tables and the existing
frame-endpoint omission on map 2-1 stay unchanged. These diagnostic drawings
are not proposed product drawings or browser visual acceptance evidence.

## Decisions taken

Keep the routed bend ceiling. Do not replace it with infeasibility of a fixed
set of straight-arrow equalities. Do not change port positions, grid size,
quality bands or any recorded baseline to obtain agreement. Production joint
selections, order, bends, downloads and execution paths remain unchanged.
