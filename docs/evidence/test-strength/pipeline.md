# Full-pipeline geometry survey

Measured on 4 December 2026 at source commit
`263c1402be8dd56d68f1c9b6d98bcf928d53b671`. This completes the corpus run
through `layout` then `refine`; it does **not** complete the invariant inventory
or the public-entry-point input-integrity inventory. No production code,
threshold, recorded quality baseline or test changed.

## Corpus and method

The repository contains eight standalone example maps and three framework
example maps, plus 23 book maps. Each input was attempted with dagre and ELK,
at natural width and 24 em: **136 original-input cases**. All 44 example
cases and 88 book cases completed. Four attempts on book map 2.1 were rejected
before layout because `timeout_outer` ends at frame `outer`, which is not a
node. These rejections are not counted as clean drawings.

Four supplemental cases use the existing comparison copy of map 2.1, which
omits only that arrow and its step reference. All four completed without hard
defects. Thus there are **140 attempts, 136 checked drawings and four
rejections**, including the supplemental cases. Run time was **40.88 seconds**,
excluding the TypeScript build. The original book fixture is unchanged.

Book geometry is stripped with `stripGeometry` before layout. Standalone
examples use their source maps. The three framework examples already contain
resolved geometry; `layout` retains it, as it does in the player. Engine names
on these twelve framework cases do not imply twelve independent placements.
Unlike the comparison page, this survey does not invent plain-hint or
required-pin variants of example files.

For each width, the measurement adapter is
`atWidth(fontTableMeasurer, raw, widthEm)`, where `raw` is the returned layout.
Both the raw and refined reports use this adapter, independently of saved
measurement metadata. This matches the width-aware server checking convention
used by `layout` with `strict`. `check()` options, including its default text
size, margin and tolerance, are unchanged.

The survey follows the player's order of layout then annotation refinement,
using deterministic font tables in place of DOM measurements. It does not
simulate DOM wrapping, real fonts, presentation selection or individual
playback frames. These results are a geometric estimate over the complete
map; they are not browser visual acceptance. Browser tests remain for CI.

## Results

The table excludes the four original-input rejections. A hard case has one or
more hard defects; the defect column counts contacts, not maps.

| Corpus                   | Engine | Width   | Checked | Hard cases | Hard defects |
| ------------------------ | ------ | ------- | ------: | ---------: | -----------: |
| Examples                 | dagre  | Natural |      11 |          0 |            0 |
| Examples                 | dagre  | 24 em   |      11 |          2 |           25 |
| Examples                 | ELK    | Natural |      11 |          0 |            0 |
| Examples                 | ELK    | 24 em   |      11 |          2 |           52 |
| Book, original sources   | dagre  | Natural |      22 |         10 |           23 |
| Book, original sources   | dagre  | 24 em   |      22 |         12 |           93 |
| Book, original sources   | ELK    | Natural |      22 |          0 |            0 |
| Book, original sources   | ELK    | 24 em   |      22 |          3 |           70 |
| Book 2.1 comparison copy | Both   | Both    |       4 |          0 |            0 |
| Total                    |        |         |     136 |         29 |          263 |

Hard defects by kind, across those 136 checked drawings:

| Report field                | Defects |
| --------------------------- | ------: |
| `labels.labels`             |      21 |
| `labels.lines`              |      86 |
| `labels.boxes`              |      82 |
| `steps.labels`              |      29 |
| `steps.boxes`               |       0 |
| `steps.steps`               |       0 |
| `lines.boxes`               |      45 |
| `overlaps`                  |       0 |
| `routes.empty`              |       0 |
| `routes.disconnected`       |       0 |
| `routes.detached`           |       0 |
| `routes.penetrates`         |       0 |
| Broken required constraints |       0 |
| Total                       |     263 |

The aggregate agrees with `report.hard` for every drawing, including the new
route verdicts. All 136 refined results pass `ResolvedMapSchema` and
`validateReferences`. Refinement preserves all node boxes and the view box
in every checked case. These are corpus observations, not proofs for arbitrary
inputs or a complete invariant count.

Before refinement, the same drawings and measurement adapters produce 275
hard defects. Refinement removes one step-number/step-number contact from
each framework example in each engine/width case: twelve defects in total.
Every other case retains its hard count. The framework examples demonstrate
why layout-only measurements can overstate the player's remaining defects.
The earlier historical report's 124 layout-only cases used a different corpus
and measurement run; its 22 hard cases are not a before/after quality baseline
for this survey.

At 24 em, coffee and door have defects with both engines. Book maps with
remaining defects are dagre's `0-1`, `1-1`, `1-3`, `2-2`, `2-4`, `2-6`,
`3-1`, `4-4`, `4-5`, `4-6`, `5-1`, `6-1`, and ELK's `1-3`, `2-4`, `5-1`.
At natural width only dagre book maps have defects: the same list except
`1-3` and `4-5`. The checker reports these contacts; successful non-strict
layout does not promise their absence. No survivor classification or
production fix is part of this survey.

## Reproduce

Run `npm run build`, then the following command from the repository root.
It discovers every example file, tries every original book map, and adds the
existing comparison copy separately. Reports are written individually outside
tracked documentation. The full measured harness additionally records source
and drawing hashes, schema/reference checks and geometry preservation.

```sh
node --input-type=module <<'JS'
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { SourceMapSchema, ResolvedMapSchema } from './dist/schema.js';
import { layout, refine, check, fontTableMeasurer } from './dist/layout/index.js';
import { dagreEngine } from './dist/layout/dagre.js';
import { elkEngine } from './dist/layout/elk.js';
import { atWidth } from './dist/layout/width.js';
import { stripGeometry, comparisonCopy } from './scripts/comparison/maps.mjs';
function files(path) {
  return readdirSync(path, { withFileTypes: true }).flatMap(e =>
    e.isDirectory() ? files(`${path}/${e.name}`) :
    e.name === 'map.json' ? [`${path}/${e.name}`] : []);
}
const inputs = files('examples').sort().map(path => {
  const json = JSON.parse(readFileSync(path, 'utf8'));
  const schema = 'viewBox' in json ? ResolvedMapSchema : SourceMapSchema;
  return [path, schema.parse(json)];
});
for (const { id, map } of JSON.parse(readFileSync('test/fixtures/book-maps.json'))) {
  inputs.push([`book/${id}`, stripGeometry(ResolvedMapSchema.parse(map))]);
  if (map.id === '2.1')
    inputs.push([`book-comparison/${id}`, stripGeometry(comparisonCopy(map))]);
}
for (const [id, source] of inputs)
  for (const [name, engine] of [['dagre', dagreEngine], ['elk', elkEngine]])
    for (const widthEm of [undefined, 24]) {
      const key = `${id}/${name}/${widthEm ?? 'natural'}`;
      try {
        const raw = await layout(source, engine, { widthEm });
        const measureLabel = atWidth(fontTableMeasurer, raw, widthEm);
        const final = refine(raw, measureLabel);
        const dir = `.cache/test-strength/pipeline-replay/${key}`;
        mkdirSync(dir, { recursive: true });
        for (const [pass, drawing] of [['raw', raw], ['refined', final]]) {
          const report = check(source, drawing, { measureLabel });
          writeFileSync(`${dir}/${pass}.json`, JSON.stringify(report, null, 2));
          console.log(key, pass, report.hard);
        }
      } catch (error) {
        console.log(key, 'rejected', error.message);
      }
    }
JS
```

Raw files in `.cache/test-strength/pipeline/`:

- `baseline.json`: state recorded before this iteration's research: one fresh
  mutation group, 22 reviewed survivors, zero fresh full-pipeline cases.
- `run.mjs`, `run.log`, `summary.json`: the measured harness, all case outcomes,
  hashes, rejection messages, revision and elapsed time.
- `reports/<corpus>/<map>/<engine>/<width>/{raw,refined}.json`: checker output
  for each completed case. No report is fabricated for a rejected case.
- `replay.mjs`, `replay.log`: a second run of the reproduction command above;
  reports are in `.cache/test-strength/pipeline-replay/`.
- `typecheck.log`, `lint.log`, `related.log`: validation output.

The initial harness setup incorrectly treated the framework examples as
source maps; strict schema parsing rejected their authored geometry before
any measurement. The corrected run selects the schema by geometry presence.
No map or schema was changed to accommodate the harness.

## Validation and next research

`npm run build`, `npm run typecheck` and `npm run lint` passed.
`npx vitest related src/layout/layout.ts src/layout/stages/refine.ts src/layout/stages/report.ts src/layout/stages/edge-routes.ts --run`
passed 794 tests in 75 files (7.35 seconds). A second run of the reproduction
command matched all 272 raw/refined reports exactly. Prettier and
`git diff --check` passed. No drawing implementation changed,
so no sketch scorer or pictures were needed. This is iteration 2; the full
verify command is not due, and the overall task is not marked done.

Next, inventory the promised invariants and every public input boundary,
including checks that are absent. Keep the remaining mutation groups, hint
interactions, MC/DC vectors and snapshot sampling separate. This survey alone
does not establish test strength or justify a new CI floor. Any follow-up
property tests must use fast-check and cover compound decisions with MC/DC,
as the author requires; the final recommendation waits for the other results.
