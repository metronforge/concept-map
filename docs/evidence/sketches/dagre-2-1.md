# Return arrows on dagre sketch 2-1

At the original size, the relation solver can place all eight within-rank
pairs in hand-drawn order. The shortest safe candidate from the previous
trace uses 11 bends. Dagre's drawing uses nine. Two return arrows each use
two bends between boxes whose horizontal extents overlap.

The trial puts both ports of a return arrow at the midpoint of the shared
horizontal span and asks the channel router to draw that arrow again.
Changing just `retry_stable` gives a drawing with all eight pairs in order,
nine bends, zero crossings and zero hard defects. Straightening `detached`
as well saves two more bends but introduces a crossing.

| Width    | Route            | Within-rank matches | Detached bends | Retry bends | Total bends | Crossings | Hard defects | Passes route safety |
| -------- | ---------------- | ------------------: | -------------: | ----------: | ----------: | --------: | -----------: | ------------------- |
| Original | Dagre            |                   4 |              2 |           2 |           9 |         1 |            0 | Yes                 |
| Original | Solver placement |                   8 |              2 |           2 |          11 |         0 |            0 | Yes                 |
| Original | Align detached   |                   8 |              0 |           2 |           9 |         1 |            0 | Yes                 |
| Original | Align retry      |                   8 |              2 |           0 |           9 |         0 |            0 | Yes                 |
| Original | Align both       |                   8 |              0 |           0 |           7 |         1 |            0 | Yes                 |
| 39 em    | Dagre            |                   4 |              2 |           2 |           9 |         1 |            0 | Yes                 |
| 39 em    | Solver placement |                   8 |              2 |           2 |          14 |         0 |            0 | No                  |
| 39 em    | Align detached   |                   8 |              0 |           2 |          12 |         0 |            0 | No                  |
| 39 em    | Align retry      |                   8 |              2 |           0 |          12 |         0 |            0 | No                  |
| 39 em    | Align both       |                   8 |              0 |           0 |          10 |         0 |            0 | No                  |

The 39 em trial sizes the text from the original-size drawing with aligned
retry ports, then repeats placement and routing. The table reports the refined
geometry. Route safety also checks contacts before refinement and measures
labels at the target width. The inspector flags `resolve_inner` and `detached`
on every solver candidate at this width. Even the shortest trial exceeds
the nine-bend cap.

Build the layout from commit `a6f6671` and run
`node scripts/sketches/trace-dagre-2-1.mjs` with that build. The script prints
the bend count of every arrow in each trial.
