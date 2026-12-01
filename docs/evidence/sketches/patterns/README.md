# Structural catalogue of joint drawing losses

This catalogue records the completed five-iteration pattern investigation. It adds
structural evidence without changing placement, routing, selection or guards.
The [join-location follow-up](joins/README.md) checks the six spacing-only
routing rejections and all three selected opposite-demand controls. The
[remaining-crossing audit](crossings/README.md) covers the other 16
spacing-increased route rejections. The [independent-path audit](independent/README.md)
covers the final eight route rejections. The [lane audit](lanes/README.md)
counts intermediate lane traversal across all 92 cases and selected controls.
The [final comparison](comparison/README.md) covers all 31 later losses and
31 selected certified controls. The [recommendation](recommendation.md)
collects the findings, limitations and next work.

[The catalogue](catalogue.md) includes all 92 map/engine/width combinations,
including successful controls. Each loss or crossing increase links to one
case report under `<engine>/<width>/<map>.md`. A case report contains endpoint
degrees, return/free status, arrow labels, endpoint lane changes, original
and joint boxes, shared channels, and crossing coordinates before and after
spacing. Each run also has a `controls.json` with the catalogue fields for
all 23 maps. [Candidate patterns](patterns.md) group those fields and state
their limitations.

Reproduce from the repository root, using the pinned engine versions:

```sh
npm run build
node scripts/sketches/trace-patterns.mjs /tmp/sketch-patterns
diff -r docs/evidence/sketches/patterns/elk /tmp/sketch-patterns/elk
diff -r docs/evidence/sketches/patterns/dagre /tmp/sketch-patterns/dagre
diff docs/evidence/sketches/patterns/catalogue.md /tmp/sketch-patterns/catalogue.md
```

Run scorers and `npm run verify` sequentially. The trace checks rejection
stages against production proposals, and replays joint port preparation and
routing with an equality assertion against the production joint route. The
unspaced view uses the router's independent shortest paths before spacing.
It is diagnostic geometry, not a proposed alternative drawing. Required
placement and routing must succeed for every traced case; the script stops
if a new refusal stage needs a different trace.

Units and interpretation:

- Coordinates and box movement use drawing units. Movement is top-left
  Euclidean displacement from the natural engine start, before reservation;
  it includes translation. The catalogue rounds its maximum to two decimals;
  case reports retain exact boxes and route points.
- Channel width is the full obstacle-to-obstacle gap across the shared run,
  clipped to routing bounds, multiplied by 64. This is the available corridor,
  not the half-corridor used to limit spacing or a rounded integer tick count.
  Axis 0 is horizontal; axis 1 is vertical.
- Return/free means a `free` constraint in the measured problem, including
  inferred returns. Labels count nonempty arrow labels, zero or one per arrow.
- Lane changes in the original catalogue count arrows with different endpoint
  lane identifiers. The separate lane audit counts non-endpoint lane interiors
  visited by paths, with exact segment indices and lane rectangles.
- Opposite demands are reversed low/high ordering constraints for two runs
  in one shared channel. A crossing pair with those demands is explicitly
  marked **join location unverified** in the original reports. The follow-up
  and remaining-crossing audits verify all 22 spacing-increased route
  rejections and three selected controls, locating each added crossing at a
  join before calling it allowed. Other pairs are called
  independent paths because the router searches them independently; they can
  still share a source or target box.
- Reserved crossing counts compare the engine fallback and routed joint
  drawing used by proposal safety, before refinement. Unspaced/spaced counts
  instead compare paths at the joint placement before label reservation.
  Rejection text also lists refined safety failures when applicable. Final
  losing measures compare with the completed existing preferred drawing.

No pictures are needed: only diagnostic scripts and new evidence change.
The bounded investigation is complete; the wider quality goal remains open.
The follow-up reports are separate so the original trace remains reproducible
unchanged. Reproduce final comparison values with the scorer commands in
its README; the other follow-ups retain their own diagnostic commands.
