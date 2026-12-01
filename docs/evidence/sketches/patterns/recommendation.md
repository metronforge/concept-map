# Recommendation after five pattern iterations

Keep the consistent shared-track ordering and all existing safety guards.
The investigation found no forbidden new channel-interior crossing in the
30 rejected book proposals, and no demonstrated routing correction that
improves selection or dagre crossings safely. Close this bounded investigation
with its catalogue and diagnostics. The wider drawing-quality goal remains
open.

## Coverage and findings

The [catalogue](catalogue.md) covers every one of the 92 map/engine/width
cases, with local structure and movement traces for all 61 losses and the
selected crossing-increase control. The [candidate groups](patterns.md) are
the initial associations; the follow-ups below resolve their open questions.
Widths repeat the same 23 maps, so counts are cases rather than independent
samples or evidence about arbitrary graphs.

| Finding                                         | Coverage                                                   | Controls and limits                                                                                         |
| ----------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Spacing adds crossings at opposite-demand joins | 22 routing rejections, 38 added intersections              | All located, at most one per pair/join; selected dagre 39 em 2-6 has the same allowed geometry              |
| Independent paths already cross                 | 24 routing rejections, 58 retained intersections           | Selected dagre 39 em 2-1 and 2-3 also cross before spacing                                                  |
| Repeated local interaction on map 3-1           | 4 rejections across engines and widths, 8 intersections    | No shared channel; misses ELK 4-2 and dagre 5-2 in the eight-case independent-path subset                   |
| Intermediate lane traversal                     | 12 routing rejections, 7 later losses, 7 selected controls | Misses 18 routing rejections; spacing preserves all lane sets                                               |
| Natural-size bend ceiling                       | 15 later losses                                            | All 15 select at 39 em; 7 have no shared channel                                                            |
| Final sketch-order regression                   | 7 later losses                                             | All are crossing-free; 5 have selected other-width controls                                                 |
| Final crossing regression                       | 4 later losses                                             | All add one crossing against the existing final drawing; selected narrow controls can preserve one crossing |
| No guarded or secondary improvement             | 5 later losses                                             | All guarded measures tie; 3 have selected other-width controls                                              |

The [first join audit](joins/README.md) and
[remaining-crossing audit](crossings/README.md) account for all 38 added
intersections. The [independent-path audit](independent/README.md) completes
local inspection of every routing rejection. The [lane audit](lanes/README.md)
adds intermediate traversal for all 92 cases, including controls. The
[final comparison](comparison/README.md) adds the 31 later losses and all
31 selected certified controls, with exact decision fields and matched
other-width outcomes. Together these explain where the pipeline stops;
none of the broad structural features supplies a safe correction by itself.

On map 3-1, `continue` → `network` intersects `C` → `response` and
`D` → `failed` at both widths with both engines. The six boxes are distinct,
no shared channel exists, and spacing leaves the complete paths unchanged.
This clears the three-case minimum for investigation but repeats only one
map. Successful controls with independent-path crossings show why simply
avoiding every crossing is not a selection rule. The prior single-pass
avoidance experiment reduced narrow dagre selections from 15 to 14 and
within-rank matches from 79 to 77; it was reverted. Do not repeat that policy.

## Next work

A separate follow-up should first test whether alternative paths on the
same certified placement can remove the repeated 3-1 interaction while
preserving every guarded drawing measure. Keep the current paths as the
fallback and include selected dagre 39 em 2-1 and 2-3 as controls. Measure
proposal survival and final selection separately: they use different
baseline drawings. A successful local experiment still needs the full
23-map, four-run guards before becoming production behavior.

Treat the 15 bend losses as a separate target: measure where their extra
turns arise before proposing a bend-reduction rule. The seven order losses
need placement evidence, since removing crossings cannot change their
already-zero crossing count. No new public API, source format, dependency,
weight search, quality-band change or safety exemption follows from this
catalogue. Allowed join crossings remain counted by drawing safety.

## Final measured state

Fresh four-way scorers retain the ordering branch's measurements:

| Engine / width | Selected crossings | Joint selections | Within-rank matches |
| -------------- | ------------------ | ---------------- | ------------------- |
| ELK natural    | 0                  | 2/23             | 103/114             |
| ELK 39 em      | 0                  | 13/23            | 99/114              |
| dagre natural  | 6                  | 1/23             | 64/114              |
| dagre 39 em    | 8                  | 15/23            | 79/114              |

The five pattern iterations add evidence, not a new production routing
policy. They do not claim a reduction in selected crossings or an increase
in joint selection. Earlier ordering changes remain tested; the timeout
configuration and rejection table remain part of the branch. The evidence
README files document reproduction with pinned engines and independent
geometry checks. No drawing changed during this evidence-only investigation.
