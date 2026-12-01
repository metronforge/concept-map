# Final comparison losses and selected controls

These four reports complete the later-loss comparison in the five-iteration
investigation. They cover all 62 certified proposals: 31 later losses and
31 selected controls. The other 30 cases fail proposal routing safety and
are covered by the local crossing audits. No recorded trace is replaced.

| Run                               | Bend ceiling | Order regression | Crossing regression | No improvement | Selected |
| --------------------------------- | ------------ | ---------------- | ------------------- | -------------- | -------- |
| [ELK natural](elk/natural.md)     | 5            | 4                | 0                   | 4              | 2        |
| [ELK 39 em](elk/39.md)            | 0            | 1                | 0                   | 1              | 13       |
| [dagre natural](dagre/natural.md) | 10           | 2                | 3                   | 0              | 1        |
| [dagre 39 em](dagre/39.md)        | 0            | 0                | 1                   | 0              | 15       |
| Total                             | 15           | 7                | 4                   | 5              | 31       |

The classification follows the production decision and its decisive measures,
not a new threshold. Raw and refined failures in one case count once. The
reports retain both crossing views, both order counts, bends and translated
pin distance. Case links give the channel, movement and endpoint features;
selected cases without a detailed path report are in the linked controls.

## Patterns and exceptions

All 15 bend-ceiling losses are natural-size drawings, and all 15 select the
joint drawing at 39 em. This covers five ELK and ten dagre cases, listed in
the reports. Seven have no shared channel; eight have shared channels.
Ordering shared tracks cannot explain a bend penalty in every member of
this group. Width changes label reservation and the existing final drawing,
and natural size alone has the bend ceiling. The matched controls therefore
show a selection-policy boundary; they do not isolate a causal routing fix.
Keep the ceiling and compare actual bends when investigating alternatives.

Seven cases lose sketch order: ELK natural 1-3, 4-5, 5-1 and 6-1; ELK 39 em
4-5; and dagre natural 3-3 and 6-2. All have zero raw/refined crossings in
both final comparison drawings. ELK 4-5 loses within-rank order at both
widths; the other five natural-size losses select the joint proposal at
39 em. A rule removing crossings alone would leave these order losses.
Moving boxes farther is not sufficient to predict rejection: dagre 6-2's
maximum movement is 930 drawing units at both widths, yet the narrow
proposal is selected. That movement includes translation, as defined in
the original catalogue.

Four cases lose on crossings after surviving proposal safety: dagre natural
2-1, 2-2 and 2-6, and dagre 39 em 2-2. Each compares zero existing crossings
with one joint crossing in both raw and refined views. In contrast, selected
dagre 39 em 2-1, 2-3 and 2-6 each preserve an existing crossing. The first
two already cross before spacing; the last adds a verified opposite-demand
join crossing. These controls show why neither a crossing nor its join
classification alone decides acceptance. Proposal safety compares against
the reserved engine fallback; final selection compares against the completed
preferred drawing. Passing the former does not imply passing the latter.

Five cases have no improvement: ELK natural 2-4, 4-3, 5-2 and 6-2, and
ELK 39 em 4-3. All guarded measures tie, while pin distance and bends do not
improve. ELK 4-3 loses at both widths; the other three natural cases select
at 39 em. These cases need a real gain, rather than a relaxed safety test.

## Reproduction

From the repository root, run the four scorers sequentially with the pinned
engines. Each command also runs its existing guards:

```sh
npm run build
node scripts/sketches/score.mjs /tmp/comparison-elk-natural elk
node scripts/sketches/score.mjs /tmp/comparison-elk-39 elk 39
node scripts/sketches/score.mjs /tmp/comparison-dagre-natural dagre
node scripts/sketches/score.mjs /tmp/comparison-dagre-39 dagre 39
```

For each map JSON, read `selection`. A non-null `counts` identifies the
certified proposals tabulated here. Copy `reason`, `measures`, `existing`
and `joint`; round only displayed pin distances to two decimals. The last
column is the same map's `selection.reason` in the other-width run. All
other numbers are exact selection-record values. These server-side records
do not prove browser text contacts. The original catalogue's `controls.json` supplies
shared-channel and movement fields. This small independent count reproduces
the loss totals from the scorer output:

```sh
python - <<'PY'
from collections import Counter
from pathlib import Path
import json
for engine in ('elk', 'dagre'):
    for width in ('natural', '39'):
        rows = [json.loads(p.read_text())['selection']
                for p in Path(f'/tmp/comparison-{engine}-{width}').glob('*.json')
                if p.stem != 'summary']
        print(engine, width, Counter(r['reason'] for r in rows
              if r['counts'] is not None))
PY
```

No production behavior or drawing changes in this report. Browser text and
contact acceptance remain the browser suite's responsibility.
