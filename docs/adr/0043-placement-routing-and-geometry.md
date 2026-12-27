# ADR 0043: placement, routing and object geometry

Status: accepted. Consolidates the rules in force from the records listed in [the index](README.md).

## Context

A layout engine proposes a drawing from measured boxes and labels. The library must preserve authored meaning, check what is actually drawn and adapt automatic drawings to the reader's screen.

## Decision

### Shared problem and geometry

- Validate source references before measuring or placing. Measure with committed server font tables or explicit host measurements. Save enough measurement metadata to reproduce the checks.
- Build one measured problem with nodes, edge labels, groups and constraints. Direction, order and the main path guide placement. Return arrows can be free of rank influence. Required pins, same-rank groups, relations and sides constrain the result. See [Layout](../LAYOUT.md) for hint forms.
- Keep the abstract engine port separate from dagre and ELK types. Treat engine coordinates as a proposal and objective. Apply lane order and containment and independently check required constraints.
- Every object has attachment geometry and an occupied extent. The first is what other objects connect to. The second includes every reachable attached mark and the space it draws, including text, badges, callouts, heads and stroke width.
- Share occupied extents across placement, routing, refinement and checks. Add new visible parts to the extent of their owner in the same change. A private margin or viewport patch cannot stand in for their geometry.
- A complete hand drawing retains its boxes, paths, viewport and authored annotations. Diagnose its geometry with the same checks. Local readability refinement may compute display positions for derived annotations.

### Placement

- The pure placement component in `src/layout/math` owns one state per axis and search branch. Hint code translates source meaning into rows with identity and strength. Layout owns measured inputs, policy and publication.
- Keep source rows distinct from engine separation rows and branch choices. The source gives empty lanes zero extent. Room reserved by the engine for those lanes is conditional geometry.
- Add required groups before trying preferences. Insert or withdraw tentative groups together. Solve the equality rows and inequalities on the same state. Keep the feasible point, nearest representative and failure explanation tied to those rows.
- Use branded units for drawing coordinates, ticks and half ticks. Stated distances use the 1/64 grid. Preserve two-sided bounds and allow multiple equally compact solutions. A compact result need not determine each coordinate uniquely. A coordinate is fixed only when its two finite bounds coincide. Tight paths witness difference bounds, a feasible nonzero shift witnesses a free direction and a checked positive cycle witnesses contradiction.
- Difference rows use graph or flow operations when their checked result suffices. General rows retain the exact rational path. Substitute only values already fixed by the rows. Checked flow witnesses certify an axis objective. Routes and presentation have their own acceptance checks. Check converted points against the original rows. Centre alignment rounds to a whole tick. For nested fractions, the checked half-tick allowance applies to a `between` row when the exact grid point is too far from the optimum.
- Solve axes separately first and search both on conflict. Try only bounded placements and blocked-arrow alternatives. Keep separation, required geometry and containment ahead of a sketch and engine closeness.
- Preferred-pin-only sketches keep their own search over proposals. With stated placement, a preferred pin already honoured can guide the representative. A pin already refused by the sketch does not re-enter the placement state.
- A source contradiction is justified by source rows. A checked grid contradiction, a failed branch, unfinished search and an unroutable candidate each have their own outcome. On a refusal, reconstruct evidence and source paths for the relevant rows. Successful drawings pass the drawing checks without needing a diagnostic receipt.

### Routing, labels and acceptance

- Route free arrows and arrows affected by box moves through shared orthogonal routing. Spread parallel paths and preserve required sides. Try the engine's label suggestion before ranking safe alternatives on and beside the route. Check every published result and report a remaining hard contact.
- Use the same pure report for authors, tests and comparison pages. The report reads source and resolved geometry. Engine metadata and placement certificates alone cannot certify drawing quality.
- Build drawing facts from measured contacts, overlaps, viewport defects, shared segments, route failures, crossings and node text across scenario variants. Identify a fact by its kind and actual objects. Distinguish repeated badges and keep the deepest simultaneous occurrence. Keep band and unrounded depth separate. Crossings remain a count.
- Required feasibility comes first. Screen against the engine drawing and the incumbent where the proposal stage compares both. Check raw and refined candidates separately for new facts, deeper existing facts or excess total depth with the applicable allowances, and added crossings.
- The stated-placement screen can permit added crossings for a lower full hard-defect count. Required geometry and route safety still hold. A tie follows the existing comparison rules.
- The exceptions to the ordinary screens cover labels meeting their own arrows when panel presentation removes those labels, overlap between two boxes held by required pins, and crossings when repairing broken required geometry. A preferred hint that fails the applicable screen is dropped with a reason.
- Compare safe sketches by dominance on hard defects, crossings, rank and within-rank order. On a tie compare pin distance and bends without trading one for the other. Keep generation order among incomparable eligible improvements. Apply bend and kept-preference filters before choosing. Depth is a safety measure.
- A post-placement route around a blocking box must reduce hard defects without adding any. Rank checked alternatives by hard defects, label contacts, crossings, bends and length.
- Refine labels and visit numbers using shared occupied geometry. The per-map quality baseline guards feasibility, facts, depth, hard counts, crossings, ordering, distance and bends separately from aggregate scores. The author approves any baseline change with its affected cases. Include visit-number contacts in the stages that model them. Additional work on shared segments is tracked in [#63](https://github.com/metronforge/concept-map/issues/63).

### Responsive presentation

- Layout owns any model-affecting measurement change. Recompute occupied extents on the adopted measurements, then place, route and check before publishing. Old drawing checks only cover their original geometry.
- The element validates selected input and loads only the chosen engine for automatic source resolution. Resolved data mounts directly. A host resolver can take precedence. The DOM observes font and width changes and uses the shared pure refinement and drawing checks at fixed placement and paths.
- The player can request a width-specific automatic drawing. Ignore results and failures from superseded requests or a destroyed player. Compare applicable checks on the displayed candidate. The browser's measured extents and the placement input are distinct.
- Keep text at least page-sized. Try a narrow drawing when the wide drawing cannot fit at that size. Use the narrow drawing when it converges and qualifies. A non-converging narrow attempt can retry with panel labels, then return to the wide drawing with local scrolling. Keep the natural visit-number reservation.
- Presentation can choose a checked wide, narrow or panel variant and retarget running playback. Changes to fixed geometry or authored data require an applicable layout decision.

### Invariants

- I11. Stages are deterministic for equal inputs.
- I12. Automatic placement checks separation and group containment.
- I13. Required constraints hold or the failure identifies them.
- I14. Label choices are ranked by cost and remaining hard overlaps are reported.
- I15. Reports derive from the source and resolved drawings independently of the proposer.
- I16. Local refinement preserves node boxes and the viewBox.
- I17. Placement diagnostics check their witnesses against the original rows.
- I18. Scaling a map leaves its drawing report unchanged.

## Reason

An engine can find a useful starting point without knowing all the author's intent. Shared measurements and independent checks keep placement, routing, publication and the visible drawing consistent.

## Cost

Exact checks and bounded searches take time. The search may give up before finding a drawing that exists. Font changes can require a fresh drawing, and hand geometry may still need an author to resolve a reported defect.
