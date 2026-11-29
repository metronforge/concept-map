# ADR 0029: shared preferred sketch placement and checked diagnostics

Status: accepted for 0.4.0 and 0.4.1; implemented in
[PR #124](https://github.com/metronforge/concept-map/pull/124) and
[PR #130](https://github.com/metronforge/concept-map/pull/130), following
[issue #122](https://github.com/metronforge/concept-map/issues/122) and
[issue #126](https://github.com/metronforge/concept-map/issues/126).

## Context

Preferred pins are sketches, not exact coordinates. ELK's starting drawing
lost some hand order and dagre ignored preferred pins. The arrow straightening
in [PR #120](https://github.com/metronforge/concept-map/pull/120) reduced
within-rank agreement. [PR #123](https://github.com/metronforge/concept-map/pull/123)
restored the engine drawing: 84/114 within-rank pairs, 1,402/1,559 rank pairs,
zero hard defects and crossings, at the cost of returning to 962 bends.
Safe sketch order needed its own placement policy.

## Decision

Both engines supply starting positions to the same preferred sketch pass.
ELK still uses interactive layering and node placement for that starting
drawing. Preferred pin centres sharing a rank coordinate on the 1/64 grid
form preferred same-rank groups. Cross-axis order within those sketch ranks
becomes minimum-gap relations. Rank groups use the shared relation machinery;
required lanes, pins and forward-arrow gaps take precedence.

Combine L1 distance to pin centres with weighted arrow straightness through
the certified objective of ADR 0028, separately on each axis. The
[weight comparison](../evidence/sketches/weights.md) records the choice.
Choose among certified axis proposals and the engine fallback after checking
routes for raw and refined hard contacts, crossings and the bend cap. An
optimal axis objective alone does not promise acceptance of a drawing.

When a checked contradiction cycle contains sketch-order or rank-group
relations, drop exactly the sketch relations in that cycle, restore the
corresponding engine bounds where present, and solve again. Keep unrelated
sketch relations. Report each dropped pair's affected preferred pins through
`onUnsupportedHints`, reusing `UnsupportedHint` with `reason: "contradiction"`.
Its `conflicts` follows the checked cycle and names pin paths, arrow ids and
lane paths. Suppress equivalent duplicate candidate reports.

`check(source, resolved)` separately judges shared sketch ranks and within-rank
order from source pins and drawn boxes. It marks affected preferred pins
`holds: false` and still reports their centre distance. It does not trust the
solver's dropped-pair metadata. A missed preference adds no hard defect.
Proposal diagnostics and drawing verdicts answer different questions.

Run the original-size ELK sketch scorer in CI. Guard at least 103/114
within-rank pairs and 1,421/1,559 rank pairs, zero hard defects and zero
crossings. This replaces the 84/114 regression guard introduced with PR #123.

## Consequences

The [23-map measurements](../evidence/sketches/README.md) show 90.35%
within-rank and 91.15% rank agreement for ELK at natural size, with zero hard
defects, zero crossings and 526 bends. At 39 em both engines have weaker order
agreement; dagre also retains defects and crossings. These are measured
results on the book maps, not guarantees for every sketch. Exact positions
need required pins; both engines place them exactly on all 23 measured maps.

The full optimisation envisioned in issue #122 is not claimed: layout still
chooses among axis proposals and an engine fallback. Explicit order relations
between distinct sketch ranks, and eliminating and counting fixed coordinates
in the sketch optimiser, remain open. No new source field or API was needed.
