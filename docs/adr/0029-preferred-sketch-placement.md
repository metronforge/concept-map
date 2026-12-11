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
[weight comparison](https://github.com/metronforge/concept-map/blob/022bff7/docs/evidence/sketches/weights.md) records the choice.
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

## Amendment: guarded joint proposals (0.5.0)

Status: accepted by the author for the joint-sketch task.

Build one relation graph over both axes, with shared rank groups, sketch order
within and between ranks, required pins, lanes and forward-arrow gaps. Drop
exactly the sketch members of checked contradiction cycles and report them.
Use two-sided bounds to eliminate fixed coordinates and count fixed/free
coordinates and boxes. Minimise the existing pin and weighted arrow terms with
multipliers 1/1, and independently check one primal/dual and complementary
slackness certificate on the final routed placement. Route the joint proposal
once; label reservation and refinement do not move its boxes.

The author's per-map acceptance decision retains the existing placement pass
alongside this proposal. Preserve the natural engine start while the existing
path completes its width pass. Compare the two actual reserved drawings only
then. Select the joint proposal when raw and refined hard defects and crossings,
within-rank agreement and rank agreement do not worsen, with at least one gain.
If those counts tie, lower translated pin distance or fewer bends can decide.
Natural drawings must also preserve their existing bend count. Reject proposals
without a surviving certificate, and keep the existing drawing on an exact tie.
Recheck required constraints and references on the selected result.

Keep joint code on demand in the preferred-sketch path. Choice records contain
the variant, reason, decisive measures, both measurement records and fixed/free
counts; they are internal data keyed weakly by the returned map, available to
the evidence script without adding map fields or public API. Merge equivalent
rotations of contradiction cycles while preserving the first reported order.

The updated [measurements](../evidence/sketches/README.md) record all four runs
and per-map choices. CI retains their measured levels in addition to the old
natural ELK guards. Narrow ELK now reaches 99/114 within-rank pairs and distance
217.55 without hard defects or crossings. Narrow dagre reaches 79/114 pairs,
with 7 hard defects and 8 crossings. These results still miss the full order
and dagre quality targets. Shared-channel spacing can add crossings; consistent
shared-track ordering remains a separate next step. ELK interactive options
remain part of the existing starting/fallback path. A returned fallback is not
claimed to be a joint optimum, and this is not a new weight-grid comparison.

## Amendment: certificates explain placement; routed drawings decide acceptance

Status: accepted by the author after the sketch acceptance investigation.

The [acceptance automaton and certificate mappings](https://github.com/metronforge/concept-map/blob/022bff7/docs/evidence/sketches/automaton/README.md)
cover 92 map, engine and width cases. Checked cycles explain dropped sketch
relations, but a dropped relation does not imply a net loss of order against
the existing drawing. The weighted L1 objective's dual bound does not bound
translated Euclidean pin distance, routed bends or gains in guarded counts.
Fixed-port equalities can be feasible while routing bends those arrows, and
preserving every previously straight arrow can still increase total bends.

Acceptance measures describe the final drawing; they are not the solver's
objective. The boundary is the routing model: ports, obstacles and shared
channels affect paths after placement. Current solver certificates therefore
cannot certify acceptance or justify skipping routing. Within-rank and rank
order remain independently counted from the final boxes; crossings, contacts
and bends remain checked on the routed drawing, with the existing baselines
and guard precedence.

Keep certificates available for diagnostics: positive cycles explain why
orders were dropped, tight bounds explain why a box cannot move, and dual
bounds certify the stated placement objective. Keep the research evidence
and replay scripts. Production placement, routing, acceptance guards, quality
bands and public contracts remain unchanged; no run-time gain is claimed.

Joint placement and routing with an objective that models drawing acceptance
is a separate research idea. It is not authorized or implemented by this task.

## Amendment: bounded proposal retry on the current responsive measurement

Status: approved by the author for the integration branch. Implementation
and qualification are pending.
[Author decision in issue #363](https://github.com/metronforge/concept-map/issues/363#issuecomment-7601839862).

This amendment adds one exception to the earlier joint-proposal limit. In
responsive preferred-sketch placement, keep the existing joint attempt and the
existing fallback. When the first joint proposal on the current narrow measured
revision is rejected, or fails to provide a guarded improvement over an eligible
incumbent on that revision, the caller may evaluate one additional deterministic
placement proposal. The additional placement must differ in coordinates from the
first when the first produced a point. Consider at most two joint proposals,
with at most one route per proposal. Natural-width, plain and authored paths retain their
existing behavior. Other retry limits and policies remain in force.

Both proposals borrow the same issued measured model, original required scope and
domain, with the approved attachment dimensions and the 1/64 output grid. Keep
explicit conditional branch and selection scopes as applicable. The natural
start may advise proposal construction. Its dimensions, receipts and bounds
belong to its own revision. The established responsive measurement reference,
required-before-preferred ordering, objective, weights, and proposal algorithms
remain in force. The implementation evidence identifies the deterministic
construction and its trigger, including why it proposes different coordinates
and how it preserves the same measured authority.

Before admitting each candidate, independently check membership in the applicable
original scope and any claimed conditional objective or certificate. Use the
existing mathematical operations and charge additional work and storage to the
applicable budget. Cancellation or an expired owner ends admission. A rejected
proposal establishes a proposal-local failure.

Check the actual routed drawing separately for raw and refined contacts and
crossings, rank and within-rank order, bends, source constraints and references.
Use the existing guarded comparison in the order already defined in this ADR.
Keep an eligible incumbent on an exact tie or when the additional proposal fails.
If no drawing on the current revision qualifies, retain the applicable refusal
or unresolved outcome.

Qualification compares the two engines at natural and 39-em widths over all 23
book maps with the existing score guards. It also exercises the trigger,
distinct placement, proposal and route limits, current dimensions, unchanged
natural/plain/authored behavior, stale proof, cancellation, cleanup, and
incumbent preservation. Existing resource, size, runtime and CI gates apply.
Issue #162 retains responsibility for whole-layout cumulative accounting.
