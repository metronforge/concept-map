# Why joint sketch drawings are not selected

[The rejection table](rejections.md) covers every book map, engine and width
that retains the existing drawing. It separates a rejected proposal from a
certified proposal that loses the final comparison. The summary also counts
selected joint drawings, so each engine/width row accounts for all 23 maps.

Of 92 cases, 31 select the joint drawing and 61 keep the existing drawing.
All 30 rejected proposals fail the crossing-count guard after routing. All
placements and routed certificates survive; none is rejected for incomplete
routes, new contacts or label reservation. The remaining 31 retained drawings
lose on the natural-size bend limit (15), a guarded regression (11), or no
improvement (5). The next repair should target the added route crossings.

Run from the repository root:

```sh
npm run build
node scripts/sketches/trace-selection.mjs /tmp/sketch-selection
```

The command writes `rejections.md` in the destination. The checked-in table
uses the current shared-channel ordering, after the three ordering changes.
It uses the same 23 book sketches, natural size and 39 em, font-table
measurements and natural engine starts as `scripts/sketches/score.mjs`.
The documented omission of the frame-endpoint arrow on map 2-1 is unchanged.

The script replays placement, routing, the objective certificate and raw/refined
drawing safety. It asserts that the traced result and reserved drawing match
`proposeJointSketch`, and that proposal acceptance agrees with `selectSketch`.
Safety details list all failed checks, including new contacts identified by
object pair, rather than only the first failed check. Contacts with the arrow's
own endpoint box are included, as in production safety checks.

Reasons in the table:

- **Contradiction:** required relations remain contradictory after recovering
  conflicting sketch preferences. Dropped preferences alone do not reject a
  proposal.
- **Infeasible:** no feasible joint placement survives.
- **Certificate:** placement or routed boxes fail independent certification.
- **Route rejected:** the router cannot complete all paths, or the drawn route
  fails required constraints, crossing counts or individual contact guards.
- **Label reservation:** a narrow drawing fails safety but the same placement
  and routes pass with natural-size labels. This identifies a width-dependent
  failure; it does not prove a particular label-placement change would fix it.
- **Regression:** a certified proposal loses on the listed guarded measures.
- **Bend-limit:** an otherwise improving natural-size proposal adds bends.
- **No-improvement:** guarded measures tie and neither secondary measure gains.

Crossing and contact failures compare with the reserved engine fallback, as
`proposeJointSketch` does. Final comparison measures compare with the existing
preferred-sketch drawing after its width passes, as `selectSketch` does. These
are different baselines. `raw` and `refined` name the two safety views, not two
routing attempts. A narrow raw drawing already includes label reservation.
Comparison distances round to two decimals in the table; selection uses the
unrounded values. No quality bands, selection rules or drawings change in this
report.
