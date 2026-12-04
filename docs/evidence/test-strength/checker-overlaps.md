# Node-overlap checker mutation baseline

Fresh partial checker rerun on 5 December 2026. This adds one module to the
coordinate-domain and checker-option slice; it does not complete the checker
group. Production code, tests, checker thresholds and weekly mutation settings
are unchanged.

The direct tests check disjoint, touching, contained and identical boxes, with
an exact intersection assertion for one partial overlap. A fast-check property
compares pair identities and intersection dimensions before and after translation.
That property is useful but does not independently establish which pairs overlap.

## Run and results

Measured source revision: `1b4ba9d878d1d2cfe3ad7aa666af2db1ff51e361`.
Stryker used both suites (`vitest.all.config.ts`), per-test coverage, four workers
and a 20,000 ms timeout allowance, including the one static mutant. The initial
run passed 976 tests in 136 seconds. External wall time was **347.49 seconds
(5 min 47.49 s)**; Stryker reported 5 min 45 s internally. Node was 24.12.0 on
Linux, with 22 logical CPUs available. Typecheck, lint and related tests overlapped
the run; this is an observed cost, not an isolated performance comparison.

| Module                               | Mutants | Killed | Timed out | Survived | No coverage |  Score |
| ------------------------------------ | ------: | -----: | --------: | -------: | ----------: | -----: |
| `src/layout/stages/node-overlaps.ts` |      32 |     30 |         0 |        1 |           1 | 93.75% |

Score is `(killed + timed out) / mutants`. No mutants were ignored or had
compile errors. Fresh checker coverage increases from two modules to three;
the complete-group count stays two of four. Reviewed undetected mutants increase
from 84 to 86 (78 survivors and eight without coverage across fresh reports).
The historical run excluded static mutants and recorded 29 killed, two survivors
and one uncovered; it is not the current baseline.

## Manual classification

| Module        | Equivalent | Untested branch | Snapshot/exact value | Missing oracle | Unread message | Total |
| ------------- | ---------: | --------------: | -------------------: | -------------: | -------------: | ----: |
| Node overlaps |          1 |               1 |                    0 |              0 |              0 |     2 |

Both undetected mutants were reviewed against their exact replacements and tests:

- **Mutant 28, line 26, EqualityOperator, survived: untested branch.**
  `h > OVERLAP_TOLERANCE` becomes `h >= OVERLAP_TOLERANCE`.
  With `a = [0, 0, 64, 32]` and `b = [0, 32 - 1/128, 64, 32]`, the
  original correctly reports no overlap, while the mutant reports shared height
  1/128. Existing exact-tolerance cases vary width, not height. The translation
  property generates integer coordinates and sizes, so cannot hit this fractional
  boundary. Four explicit probes check absent geometry, vertical separation,
  exact equality and just beyond equality; only exact equality distinguishes it.
- **Mutant 4, line 17, ArrayDeclaration, no coverage: equivalent mutant.**
  The empty array for a boxless node becomes `["Stryker was here"]`. Later
  destructuring treats that string as an entry whose id is `"S"` and whose box
  is `"t"`. Destructuring that box gives `ax = "t"` and undefined remaining
  coordinates. Comparisons against any real box produce NaN shared depths and
  cannot pass the overlap guard. The same holds for two such entries. Extra
  entries therefore add no reported overlap, change no real pair's order and
  do not throw. This argument establishes equivalence for the intended plain-data
  input domain; 32 comparisons with missing boxes before, between and after real
  boxes corroborate it. The boxless branch remains unexecuted by existing tests,
  but this particular replacement is not evidence of a wrong result.

An initial research probe required every undetected mutant to change output;
it failed for mutant 4. Reviewing the string destructuring established why that
assumption was wrong. The corrected harness separates the equivalent samples
from the distinguishing probe. No production bug was found.

## What this supports

A follow-up should exercise overlap boundaries on both axes with fast-check and
use independent intersection expectations alongside translation invariance.
The compound width/height guard should also receive MC/DC pairs, as the author
requires for follow-ups. Missing-box coverage is worth recording separately from
mutation score: this uncovered replacement happens to preserve results. These
two cases do not justify a new checker threshold or any test rewrite here.
Remaining checker modules, the relation group, cheaper mutation modes and controlled
hint interactions still need measurement before a final recommendation.

## Reproduction and raw files

From the repository root, with locked dependencies installed:

```sh
npm run build
mkdir -p .cache/test-strength/checker-overlaps
python3 - <<'PYBASE'
import hashlib, json, pathlib, subprocess
root = pathlib.Path('.cache/test-strength/checker-overlaps')
files = [pathlib.Path('src/layout/stages/node-overlaps.ts')]
files += sorted(pathlib.Path('test/unit').rglob('*.test.ts'))
baseline = {'sourceRevision': subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip(),
            'sourceTestHashes': {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}}
(root / 'baseline.json').write_text(json.dumps(baseline, indent=2) + '\n')
PYBASE
/usr/bin/time -p -o .cache/test-strength/checker-overlaps/time.txt \
  npx stryker run --mutate 'src/layout/stages/node-overlaps.ts' \
  --reporters clear-text,json --coverageAnalysis perTest \
  --concurrency 4 --timeoutMS 20000 \
  > .cache/test-strength/checker-overlaps/run.log 2>&1
cp reports/mutation/mutation.json .cache/test-strength/checker-overlaps/mutation.json
python3 .cache/test-strength/checker-overlaps/summarize.py
node .cache/test-strength/checker-overlaps/probes.mjs
```

The actual run used an ignored configuration copy with identical options and
`jsonReporter.fileName` directed to the cache report. The command above uses the
standard report path and copies it. Both use the unchanged weekly configuration's
`vitest.all.config.ts`; neither excludes static mutants.

Save the complete scripts below at their named cache paths before running them.
Raw report, timing, source/test provenance, config, logs, `review-candidates.json`,
handwritten `survivors.json`, `counts.json`, `class-counts.json` and `probes.json`
remain in `.cache/test-strength/checker-overlaps/`. The summary verifies all 221
source/test hashes and source equality. If the ignored manual list is lost,
the two records above provide its classifications and reasons; mutant ids are
local to this run and may change with Stryker versions.

`summarize.py`:

```python
"""Recount outcomes and check provenance; classifications remain manual."""
import collections
import hashlib
import json
import pathlib

root = pathlib.Path(__file__).parent
report = json.loads((root / 'mutation.json').read_text())
baseline = json.loads((root / 'baseline.json').read_text())
for filename, digest in baseline['sourceTestHashes'].items():
    assert hashlib.sha256(pathlib.Path(filename).read_bytes()).hexdigest() == digest, filename
counts = {}
candidates = []
for filename, data in report['files'].items():
    source = pathlib.Path(filename).read_bytes()
    assert source.decode() == data['source'], filename
    assert hashlib.sha256(source).hexdigest() == baseline['sourceTestHashes'][filename]
    outcomes = collections.Counter(m['status'] for m in data['mutants'])
    total = sum(outcomes.values())
    valid = total - outcomes['Ignored'] - outcomes['CompileError']
    counts[filename] = dict(outcomes, total=total,
        score=100 * (outcomes['Killed'] + outcomes['Timeout']) / valid)
    for m in data['mutants']:
        if m['status'] not in ('Survived', 'NoCoverage'):
            continue
        start, end = m['location']['start'], m['location']['end']
        lines = data['source'].splitlines()
        candidates.append(dict(file=filename, id=m['id'], line=start['line'],
            mutator=m['mutatorName'], status=m['status'], replacement=m['replacement'],
            original='\n'.join(lines[start['line']-1:end['line']]),
            classification=None, reason=None, tests=m.get('coveredBy', [])))
(root / 'counts.json').write_text(json.dumps(counts, indent=2)+'\n')
(root / 'review-candidates.json').write_text(json.dumps(candidates, indent=2)+'\n')
print(json.dumps(counts, indent=2))
review_path = root / 'survivors.json'
if review_path.exists():
    review = json.loads(review_path.read_text())
    assert {m['id'] for m in review} == {m['id'] for m in candidates}
    allowed = {'equivalent mutant', 'untested branch', 'snapshot/exact value',
               'missing oracle', 'message text no test reads'}
    by_id = {m['id']: m for m in candidates}
    classes = {}
    for m in review:
        assert m['classification'] in allowed and m['reason']
        for key in ('file', 'line', 'mutator', 'status', 'replacement', 'original'):
            assert m[key] == by_id[m['id']][key], (m['id'], key)
    for filename in counts:
        classes[filename] = dict(collections.Counter(
            m['classification'] for m in review if m['file'] == filename))
    (root / 'class-counts.json').write_text(json.dumps(classes, indent=2)+'\n')
    print(json.dumps(classes, indent=2))
else:
    for m in candidates:
        print(f"{m['id']} {m['file']}:{m['line']} {m['mutator']} {m['status']}\n"
              f"  {m['original']}\n  => {m['replacement']}")
```

`probes.mjs`:

```js
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import assert from "node:assert/strict";
const root = path.dirname(new URL(import.meta.url).pathname);
const report = JSON.parse(fs.readFileSync(path.join(root, "mutation.json")));
const file = "src/layout/stages/node-overlaps.ts";
const data = report.files[file];
async function load(mutant) {
  let source = data.source;
  if (mutant) {
    const offset = (p) =>
      source
        .split("\n")
        .slice(0, p.line - 1)
        .reduce((n, line) => n + line.length + 1, 0) +
      p.column -
      1;
    source =
      source.slice(0, offset(mutant.location.start)) +
      mutant.replacement +
      source.slice(offset(mutant.location.end));
  }
  const js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2023,
    },
  }).outputText;
  return import(
    "data:text/javascript;base64," + Buffer.from(js).toString("base64")
  );
}
const drawn = (boxes) => ({
  nodes: Object.fromEntries(
    Object.entries(boxes).map(([id, box]) => [id, box === null ? {} : { box }]),
  ),
});
const cases = [
  { name: "no box", boxes: { a: [0, 0, 64, 32], b: null }, expected: [] },
  {
    name: "vertical threshold",
    boxes: { a: [0, 0, 64, 32], b: [0, 32 - 1 / 128, 64, 32] },
    expected: [],
  },
  {
    name: "vertical separation",
    boxes: { a: [0, 0, 64, 32], b: [0, 100, 64, 32] },
    expected: [],
  },
  {
    name: "vertical beyond threshold",
    boxes: { a: [0, 0, 64, 32], b: [0, 32 - 1 / 64, 64, 32] },
    expected: [{ pair: ["a", "b"], box: [0, 32 - 1 / 64, 64, 1 / 64] }],
  },
];
function observe(fn) {
  try {
    return { outcome: "returned", value: fn() };
  } catch (error) {
    return { outcome: "threw", name: error.name, message: error.message };
  }
}
const original = await load();
for (const c of cases)
  assert.deepEqual(original.nodeOverlaps(drawn(c.boxes)), c.expected);
const equivalent = await load(data.mutants.find((m) => m.id === "4"));
let equivalentSamples = 0;
// Put absent boxes before, between and after every represented box.
for (const c of cases) {
  const entries = Object.entries(c.boxes);
  for (let mask = 0; mask < 8; mask++) {
    const nodes = Object.fromEntries([
      ...(mask & 1 ? [["before", {}]] : []),
      [entries[0][0], entries[0][1] === null ? {} : { box: entries[0][1] }],
      ...(mask & 2 ? [["middle", {}]] : []),
      [entries[1][0], entries[1][1] === null ? {} : { box: entries[1][1] }],
      ...(mask & 4 ? [["after", {}]] : []),
    ]);
    assert.deepEqual(
      equivalent.nodeOverlaps({ nodes }),
      original.nodeOverlaps({ nodes }),
    );
    equivalentSamples++;
  }
}
const results = [];
for (const m of data.mutants.filter((m) =>
  ["Survived", "NoCoverage"].includes(m.status),
)) {
  if (m.id === "4") continue;
  const mutant = await load(m);
  const observations = cases.map((c) => ({
    name: c.name,
    boxes: c.boxes,
    original: observe(() => original.nodeOverlaps(drawn(c.boxes))),
    mutant: observe(() => mutant.nodeOverlaps(drawn(c.boxes))),
  }));
  const distinctions = observations.filter(
    (o) => JSON.stringify(o.original) !== JSON.stringify(o.mutant),
  );
  assert.ok(distinctions.length, `no distinction for ${m.id}`);
  results.push({
    id: m.id,
    observations,
    distinctions: distinctions.map((o) => o.name),
  });
}
fs.writeFileSync(
  path.join(root, "probes.json"),
  JSON.stringify(
    { originalCases: cases.length, equivalentSamples, results },
    null,
    2,
  ) + "\n",
);
console.log(
  JSON.stringify({
    originalCases: cases.length,
    equivalentSamples,
    distinguishedMutants: results.length,
    distinctions: results.map((r) => ({ id: r.id, cases: r.distinctions })),
  }),
);
```

## Validation

`npm run typecheck` and `npm run lint` passed.
`npx vitest related src/layout/stages/node-overlaps.ts --run` passed 792 fast tests
in 74 files (7.28 seconds). Summary/probe replay checks the counts, manual classes,
source/test hashes, four original expectations, 32 equivalent comparisons and
the one distinguishing boundary case. Formatting and diff checks passed.
Iteration 13 does not require full verification; iteration 12 passed it.
No production/test changes, drawing changes, sketch scorer or browser tests.
