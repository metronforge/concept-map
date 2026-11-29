# Sketch pairs dropped because of contradictions

The [summary](summary.md) links one report per book map and engine, including
maps with no dropped pairs. These reports use preferred pins at the original
width and the deterministic server font table. They cover all 23 maps with
both ELK and dagre.

| Engine | Order records | Rank-group records | Affected pins | Callback diagnostics |
| ------ | ------------: | -----------------: | ------------: | -------------------: |
| ELK    |            22 |                 43 |            91 |                  127 |
| dagre  |            15 |                 45 |           101 |                  118 |

Each row in a map report names the dropped relation and both boxes. An `order`
relation asks boxes on the same sketch rank to keep their order across it.
A `rank group` relation asks a member to share the first member's rank.
The checked cycle lists the solver relations that contradict each other.
`Callback conflicts` translates sketch relations into the author's pin paths
and lane bounds into lane paths, keeping arrow ids. `Affected pin paths` names
the pins reported with `reason: "contradiction"` for that dropped pair.

Repeated reports of the same pair and cycle from equivalent placement
candidates are counted once. A pair with different cycles has separate rows.
Affected pins are counted once per map; callback diagnostics distinguish the
same pin with different conflict lists. Multiple pair records can produce the
same callback diagnostic. Counts describe discarded relations during proposal
construction, including proposals that routing or quality checks later reject.
They do not count order misses in the final drawing or claim that `check()`
independently verified the callback metadata.

Reproduce from the repository root:

```sh
npm run build
node scripts/sketches/trace-contradictions.mjs
```

Pass an output directory to inspect a fresh run without replacing these files:

```sh
node scripts/sketches/trace-contradictions.mjs /tmp/sketch-contradictions
```

The script traces the checked cycles at the proposal stage, translates each
with the same path translator as layout, and separately runs public `layout()`.
It asserts that the traced diagnostics equal the preferred-pin contradiction
diagnostics delivered by `onUnsupportedHints` for every map and engine.
This assertion checks trace coverage; the relation solver checks each cycle
before recording it. The script changes no layout result or quality threshold.
Map 2-1 retains the comparison's documented omission of the arrow to its outer
frame; the report repeats that note.
