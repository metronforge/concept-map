# Hint interactions exercised by existing tests

Partial execution inventory measured on 5 December 2026. Before this audit,
no current hint-pair matrix was documented. Existing tests reach **110 of 448
nominal distinct-kind pair cells** (24.55%); 338 are unobserved. This is an
execution count, not a count of assertions proving preservation. The [controlled seven-pair experiment](controlled-interactions.md) separately
measures small-map outcomes: 112 cells, 96 comparable returned drawings,
16 existing capability refusals and no changed verdicts or diagnostic reasons.
Controlled book-sketch cases remain outside that bounded experiment.

## Counting method

The eight kinds are pin, sameRank, free, side, relation, align, between and
equalSpacing. Choose two distinct kinds, one preferred/required strength for
each, an adapter (dagre/ELK), and direction (down/right):
`28 × 4 × 2 × 2 = 448`. These are nominal schema combinations; unsupported
capabilities and contradictory geometry are not removed from the denominator.
Multiple hints of one kind do not add cells. Same-kind pairs are outside this
denominator; mixed strengths occurred for pin and relation in both adapters
with down direction, and side in ELK/down.

An ignored Vite transform wraps `placeWithHints`, preserving its arguments,
return value and thrown error. It records stated constraints at entry and the
stage outcome at completion, with the current test name and file. Direction
uses the source default of down. Both fast and slow related suites run. This
observes the shared placement boundary, including width passes, rather than
counting test cases or final public drawings. Resolved inputs that bypass
placement, invalid inputs rejected earlier, and tests only calling internal
solvers are outside this inventory. Adapter names identify the built-in paths;
a search found no dagre/ELK named fake adapter in the test tree.

A cell is observed when one call contains both kind/strength combinations.
Other hints may be present; no claim of isolated pairwise causality is made.
The raw report retains every distinct file/test/outcome witness per cell.
Test setup without a current test name and other adapter names are excluded.

## Observed cells

Each entry below counts strength combinations out of four. A zero means no
attributed call reached placement with that combination, not unsupported or
incorrect behavior.

| Hint kinds              | Dagre/down | Dagre/right | ELK/down | ELK/right |
| ----------------------- | ---------: | ----------: | -------: | --------: |
| pin + sameRank          |          2 |           1 |        2 |         1 |
| pin + free              |          3 |           0 |        3 |         0 |
| pin + side              |          1 |           0 |        1 |         0 |
| pin + relation          |          3 |           3 |        3 |         3 |
| pin + align             |          1 |           1 |        1 |         1 |
| pin + between           |          2 |           2 |        1 |         1 |
| pin + equalSpacing      |          1 |           1 |        1 |         1 |
| sameRank + free         |          1 |           2 |        1 |         2 |
| sameRank + side         |          0 |           0 |        0 |         0 |
| sameRank + relation     |          4 |           4 |        3 |         3 |
| sameRank + align        |          1 |           1 |        1 |         1 |
| sameRank + between      |          1 |           1 |        1 |         1 |
| sameRank + equalSpacing |          1 |           1 |        1 |         1 |
| free + side             |          1 |           0 |        1 |         0 |
| free + relation         |          1 |           0 |        1 |         0 |
| free + align            |          0 |           0 |        0 |         0 |
| free + between          |          0 |           0 |        0 |         0 |
| free + equalSpacing     |          0 |           0 |        0 |         0 |
| side + relation         |          1 |           0 |        1 |         0 |
| side + align            |          0 |           0 |        0 |         0 |
| side + between          |          0 |           0 |        0 |         0 |
| side + equalSpacing     |          0 |           0 |        0 |         0 |
| relation + align        |          3 |           1 |        3 |         1 |
| relation + between      |          3 |           1 |        3 |         1 |
| relation + equalSpacing |          3 |           1 |        3 |         1 |
| align + between         |          2 |           0 |        2 |         0 |
| align + equalSpacing    |          1 |           0 |        1 |         0 |
| between + equalSpacing  |          1 |           0 |        1 |         0 |

Totals: dagre/down 37/112, dagre/right 20/112, ELK/down 35/112 and
ELK/right 18/112. Seven kind pairs have no observed cell: sameRank+side,
free+align, free+between, free+equalSpacing, side+align, side+between and
side+equalSpacing. This repeated absence supports prioritizing mixed edge and
node hints in the remaining experiments; it does not establish a defect.

Of 706 attributed placement calls, 669 use the two adapters and 37 use other
placers. Another 55 setup calls are excluded. The adapter calls yield 653
`placed`, seven `unsupported-constraints` and nine thrown outcomes. Of the
110 observed cells, 103 have a placed witness and eight have a non-placed
witness (one has both). All tests pass: non-placed outcomes here are not a
measured count of unexpected failures. Nor does a placed stage prove that
final selection, refinement or another hint's outcome is preserved.

For example, required pin + preferred free is observed only downwards in
`hint-composition.slow.test.ts`, for both adapters. That test checks the
required pin and dropped-pin diagnostics. The map also has preferred pins;
it does not isolate required pin + free dispatch, consistent with the missing
free-flag independence pair in [the dispatch audit](mcdc-composed.md).
The dropped preferred same-rank case in that file also compares other pin
verdicts and node geometry. Those are useful existing preservation checks,
not a matrix-wide oracle. No tests or production behavior were changed.

## Reproduction

From the repository root, save the two complete scripts below at their named
cache paths, then run:

```sh
mkdir -p .cache/test-strength/interactions
rm -f .cache/test-strength/interactions/trace.jsonl
npx vitest related src/layout/place-with-hints.ts --run \
  --config .cache/test-strength/interactions/trace.config.mjs
python3 .cache/test-strength/interactions/summarize.py
```

The first traced run passed 758 tests in 57 files in 32.52 seconds. A second
run passed the same tests in 38.57 seconds and reproduced every cell, witness,
call count and source/test hash exactly. Scripts extracted from this report
repeated the same result (758 tests / 57 files, 31.69 seconds).
Raw `trace.jsonl`, `coverage.json`, `source-test-hashes.json`, baseline,
replay copies and check logs stay under `.cache/test-strength/interactions/`.
Hash manifests cover all 220 unit-test files and both inspected source files.
Fresh mutation recounts remain two of four groups, 73 reviewed undetected
mutants: schema/colour/URL 229 killed and 22 survived; composition 286 killed,
44 survived and seven uncovered. No sketch scorer or pictures are affected.

`trace.config.mjs`:

```js
import { defineConfig } from "vitest/config";
import path from "node:path";
const output = path.resolve(".cache/test-strength/interactions/trace.jsonl");
export default defineConfig({
  plugins: [
    {
      name: "observe-hint-pairs",
      enforce: "pre",
      transform(code, id) {
        if (!id.endsWith("/src/layout/place-with-hints.ts")) return;
        const needle = "export async function placeWithHints(";
        if (code.split(needle).length !== 2)
          throw Error("Review placement source");
        return {
          code:
            `import { appendFileSync as traceWrite } from 'node:fs';
import { expect as traceExpect } from 'vitest';\n` +
            code.replace(needle, "async function traceOriginal(") +
            `
export async function placeWithHints(...args: Parameters<typeof traceOriginal>) {
  const [map, problem, placer] = args;
  const state = traceExpect.getState();
  const row = { test: state.currentTestName, file: state.testPath,
    engine: placer.name, direction: map.direction ?? 'down',
    hints: problem.constraints.filter(c => c.origin === 'stated')
      .map(c => ({kind: c.kind, strength: c.strength})) };
  try {
    const result = await traceOriginal(...args);
    traceWrite(${JSON.stringify(output)}, JSON.stringify({...row, outcome: result.kind}) + '\\n');
    return result;
  } catch (error) {
    traceWrite(${JSON.stringify(output)}, JSON.stringify({...row, outcome: 'threw',
      error: error instanceof Error ? error.name : typeof error}) + '\\n');
    throw error;
  }
}`,
          map: null,
        };
      },
    },
  ],
  test: {
    include: ["test/unit/**/*.test.ts"],
    environment: "node",
    testTimeout: 20000,
  },
});
```

`summarize.py`:

```python
"""Count observed distinct-kind hint pairs; execution is not an oracle."""
import collections
import hashlib
import itertools
import json
import pathlib

root = pathlib.Path('.cache/test-strength/interactions')
kinds = ['pin', 'sameRank', 'free', 'side', 'relation', 'align', 'between', 'equalSpacing']
strengths = ['preferred', 'required']
engines = ['dagre', 'elk']
directions = ['down', 'right']
cells = {}
for a, b in itertools.combinations(kinds, 2):
    for sa, sb, e, d in itertools.product(strengths, strengths, engines, directions):
        cells[(a, sa, b, sb, e, d)] = []
rows = [json.loads(line) for line in root.joinpath('trace.jsonl').read_text().splitlines()]
counts = collections.Counter()
same_kind = set()
for row in rows:
    if not row.get('test'):
        counts['unattributed'] += 1
        continue
    counts['attributed'] += 1
    if row['engine'] not in engines:
        counts['other_engine'] += 1
        continue
    counts['adapter_calls'] += 1
    counts['outcome_' + row['outcome']] += 1
    assert row['direction'] in directions
    hints = {(h['kind'], h['strength']) for h in row['hints']}
    assert all(k in kinds and s in strengths for k, s in hints)
    for a, sa, b, sb, e, d in cells:
        if e == row['engine'] and d == row['direction'] and (a, sa) in hints and (b, sb) in hints:
            witness = {'file': row['file'].replace(str(pathlib.Path.cwd()) + '/', ''),
                       'test': row['test'], 'outcome': row['outcome']}
            if witness not in cells[(a, sa, b, sb, e, d)]:
                cells[(a, sa, b, sb, e, d)].append(witness)
    for kind in kinds:
        if all((kind, s) in hints for s in strengths):
            same_kind.add((kind, row['engine'], row['direction']))
coverage = []
print('pair | dagre/down | dagre/right | elk/down | elk/right')
for a, b in itertools.combinations(kinds, 2):
    values = []
    for e, d in itertools.product(engines, directions):
        values.append(sum(bool(cells[(a, sa, b, sb, e, d)]) for sa, sb in itertools.product(strengths, repeat=2)))
    coverage.append({'kinds': [a, b], 'counts': values})
    print(f'{a} + {b} | ' + ' | '.join(map(str, values)))
result = {'counts': dict(sorted(counts.items())), 'total_cells': len(cells),
          'observed_cells': sum(bool(v) for v in cells.values()),
          'table': coverage, 'same_kind_mixed_strength': sorted(same_kind),
          'cells': [{'key': k, 'witnesses': sorted(v, key=lambda w: (w['file'], w['test'], w['outcome']))}
                    for k, v in cells.items()]}
root.joinpath('coverage.json').write_text(json.dumps(result, indent=2) + '\n')
files = sorted(pathlib.Path('test/unit').rglob('*.test.ts')) + [pathlib.Path('src/layout/place-with-hints.ts'), pathlib.Path('src/schema/hints.ts')]
hashes = {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
root.joinpath('source-test-hashes.json').write_text(json.dumps(hashes, indent=2) + '\n')
print(json.dumps({k: v for k, v in result.items() if k not in ('cells', 'table')}, indent=2))
```
