# Relation measurements and bookkeeping mutation baseline

Fresh partial relation-group run on 5 December 2026. Production code, tests,
checker thresholds and weekly mutation settings are unchanged.

## Run and results

Source revision: `868299d35a0a225fbe775ab07d0ec221d3fea417`.
Both suites ran through `vitest.all.config.ts`, with per-test coverage, four
workers, static mutants enabled and a 20,000 ms timeout allowance. Three
static mutants were retained. The initial run passed 910 tests in 127 seconds.
External wall time was **173.03 seconds (2 min 53.03 s)**; Stryker reported
2 min 51 s internally. Node 24.12.0, Linux, 22 logical CPUs. Full verification
and related tests overlapped the run; this is observed cost, not an isolated
benchmark or a cheaper-mode comparison.

| Module                   | Mutants | Killed | Timed out | Survived | No coverage |  Score |
| ------------------------ | ------: | -----: | --------: | -------: | ----------: | -----: |
| `stated-measurements.ts` |      33 |     25 |         0 |        7 |           1 | 75.76% |
| `stated-parts.ts`        |       3 |      3 |         0 |        0 |           0 |   100% |
| `stated-types.ts`        |      13 |     13 |         0 |        0 |           0 |   100% |
| Total                    |      49 |     41 |         0 |        7 |           1 | 83.67% |

Paths are under `src/layout/relations/`. Score is killed / generated here:
there are no timeouts, ignored mutants, compile errors or runner errors.
Fresh relation coverage increases from zero modules to three. The complete
mutation-group count remains three of four. Reviewed undetected mutants rise
from 161 to **169** (154 survivors and fifteen without coverage); the six
parser runner errors remain inconclusive and are outside that review count.
All ten earlier fresh-report recounts remain unchanged. Historical measurement
counts were 27 killed, five survived and one uncovered; this run replaces those
figures for this module, without treating old classifications as current.

## Manual survivor classes

| Module       | Equivalent | Untested branch | Snapshot/exact value | Missing oracle | Unread message | Total |
| ------------ | ---------: | --------------: | -------------------: | -------------: | -------------: | ----: |
| Measurements |          0 |               7 |                    0 |              0 |              1 |     8 |
| Parts        |          0 |               0 |                    0 |              0 |              0 |     0 |
| Types        |          0 |               0 |                    0 |              0 |              0 |     0 |

Every undetected mutant was read individually with its source, existing
assertions and execution witnesses. The uncovered replacement changes only an
exception message; the other seven remove validation on absent input partitions.
No new production bug was found. Representative cases:

- IDs 13, 14 and 16 weaken the size-record guard. A surplus node id is accepted
  by each mutant. Existing missing/empty-size fixtures still fail later per-box
  checks, so they do not establish exact record membership. Nullish records also
  distinguish two replacements at the helper boundary, but the public certificate
  shape check filters those before this helper.
- IDs 26, 27 and 28 weaken array/length validation. A size with matching first
  two dimensions and an extra third element distinguishes all three. An array-like
  object with `length: 2` also distinguishes 26 and 27. The existing malformed
  certificate uses `{ a: "wide" }`; its cardinality/dimension mismatch conceals
  these missing shape cases. Correctly altered width/height fixtures do protect
  the dimension comparisons themselves.
- ID 4 removes the safe-grid guard. NaN, infinities and `2 ** 47` distinguish it;
  the original throws a RangeError. ID 6 changes that RangeError's message to
  empty text. Its branch has no execution witness, so it is classified as unread
  message, with the overlapping missing invalid-number input made explicit.

The distinction is missing inputs rather than a snapshot replacing a property.
`stated-certificate.test.ts` checks both changed box dimensions, missing sizes
and a changed recorded width; its exact normalized-size expectation states a
concrete contract. This slice supplies no reason to delete that assertion.
Further checker/relation assertion sampling remains separate unfinished work.

The isolated replay checks 22 original expectations and distinguishes all eight
undetected mutants in **22 mutant/case observations**. Replacements are wrapped
as expressions to preserve Stryker's AST grouping. The initial harness had a
column-offset error, then omitted that grouping; both were corrected before
recording the final observations. No source or test was changed for the probes.
These finite examples distinguish replacements; they are not a complete oracle
or an MC/DC inventory. They support a later fast-check property over record
membership, array shape and safe normalized dimensions, with independence pairs
for the compound guard. Threshold choices await the remaining research.

## Reproduction and raw files

From the repository root with locked dependencies installed:

```sh
npm run build
mkdir -p .cache/test-strength/relation-foundations
python3 - <<'PYBASE'
import hashlib, json, pathlib, subprocess
root = pathlib.Path('.cache/test-strength/relation-foundations')
files = [pathlib.Path('src/layout/relations/stated-' + n + '.ts')
         for n in ['parts', 'types', 'measurements']]
files += sorted(pathlib.Path('test/unit').rglob('*.test.ts'))
baseline = {'sourceRevision': subprocess.check_output(
    ['git', 'rev-parse', 'HEAD'], text=True).strip(),
    'sourceTestHashes': {str(p): hashlib.sha256(p.read_bytes()).hexdigest()
                         for p in files}}
(root / 'baseline.json').write_text(json.dumps(baseline, indent=2)+'\n')
PYBASE
/usr/bin/time -p -o .cache/test-strength/relation-foundations/time.txt \
  npx stryker run \
  --mutate 'src/layout/relations/stated-{parts,types,measurements}.ts' \
  --reporters clear-text,json --coverageAnalysis perTest \
  --concurrency 4 --timeoutMS 20000 \
  > .cache/test-strength/relation-foundations/run.log 2>&1
cp reports/mutation/mutation.json .cache/test-strength/relation-foundations/mutation.json
python3 .cache/test-strength/relation-foundations/summarize.py
python3 .cache/test-strength/relation-foundations/review.py
python3 .cache/test-strength/relation-foundations/summarize.py
node .cache/test-strength/relation-foundations/probes.mjs
```

The actual run used an ignored configuration copy with these options and the
JSON output directed into the cache. Both inherit the unchanged weekly config's
`vitest.all.config.ts`. Save the following complete scripts at the named cache
paths before replay. The manual ids belong to this report; review new outcomes
rather than reusing these decisions blindly. Raw report, config, timing,
environment, 223 source/test hashes, candidates, manual decisions, counts,
execution witnesses, probes and validation logs stay in that cache folder.

### `summarize.py`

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
    valid = total - outcomes['Ignored'] - outcomes['CompileError'] - outcomes['RuntimeError']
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

# Preserve the exact execution witnesses for manual assertion review.
tests = {t['id']: {'file': filename, 'name': t['name']}
         for filename, data in report['testFiles'].items() for t in data['tests']}
witnesses = [{'id': m['id'], 'tests': [tests[i] for i in m['tests']]}
             for m in candidates]
(root / 'coverage-witnesses.json').write_text(json.dumps(witnesses, indent=2)+'\n')
print(json.dumps({'sourceTestHashes': len(baseline['sourceTestHashes']),
    'staticMutants': sum(m.get('static', False) for d in report['files'].values()
                         for m in d['mutants'])}))
```

### `review.py`

```python
"""Manual review decisions; ids refer only to this fresh report."""
import json
import pathlib
root = pathlib.Path(__file__).parent
reasons = {
    '6': ('message text no test reads', 'The unsafe-grid exception branch has no execution witness; changing its message preserves rejection. Invalid-number probes distinguish the text.'),
    '4': ('untested branch', 'No executed input reaches unsafe rounded ticks. NaN, infinities and 2**47 must throw, but the replacement returns a non-safe value.'),
    '13': ('untested branch', 'Removing the entire size-record guard accepts a surplus id. Existing missing-size cases fail later per-box checks and cannot distinguish this case.'),
    '14': ('untested branch', 'Changing OR to AND accepts a surplus size id and throws for nullish records at the helper boundary; the latter are filtered by certificate shape validation.'),
    '16': ('untested branch', 'Ignoring size-record cardinality accepts extra ids; existing empty/missing sizes are still rejected because a required box has no size.'),
    '26': ('untested branch', 'Skipping array and length validation accepts an array-like object or a three-element size. Existing malformed fixtures do not preserve matching first two dimensions.'),
    '27': ('untested branch', 'Replacing the array/length conjunction with OR accepts long arrays or matching-length array-like objects when both dimension values match. Existing malformed shapes have missing or mismatched dimensions.'),
    '28': ('untested branch', 'Skipping exact length accepts a third element after two matching dimensions. No test supplies this record shape.'),
}
review = json.loads((root / 'review-candidates.json').read_text())
assert {m['id'] for m in review} == reasons.keys()
for m in review:
    m['classification'], m['reason'] = reasons[m['id']]
(root / 'survivors.json').write_text(json.dumps(review, indent=2)+'\n')
```

### `probes.mjs`

```js
import fs from "node:fs/promises";
import ts from "typescript";
import assert from "node:assert/strict";
const root = ".cache/test-strength/relation-foundations";
const report = JSON.parse(await fs.readFile(`${root}/mutation.json`, "utf8"));
const cases = [
  ["ticks integer", "ticks", [1], 64],
  ["ticks fraction rounds up", "ticks", [1.001], 65],
  ["ticks negative fraction", "ticks", [-1.001], -64],
  [
    "ticks safe boundary",
    "ticks",
    [Number.MAX_SAFE_INTEGER / 64],
    Number.MAX_SAFE_INTEGER,
  ],
  ...[NaN, Infinity, -Infinity, 2 ** 47].map((v, i) => [
    `ticks invalid ${i}`,
    "ticks",
    [v],
    {
      error: "RangeError",
      message: "Relation measurements must fit the exact 1/64 grid",
    },
  ]),
  [
    "sizes preserve ids and dimensions",
    "measuredSizes",
    [{ a: [0, 0, 1.001, 2.001], b: [0, 0, 3, 4] }],
    { a: [65, 129], b: [192, 256] },
  ],
  ["sizes empty", "measuredSizes", [{}], {}],
  [
    "check valid unequal dimensions",
    "checkMeasurements",
    [{ a: [0, 0, 1.001, 2.001] }, { a: [65, 129] }],
    true,
  ],
  ["check no sizes", "checkMeasurements", [{}, undefined], false],
  ["check null sizes", "checkMeasurements", [{}, null], false],
  ["check empty sizes", "checkMeasurements", [{}, {}], true],
  ["check wrong count", "checkMeasurements", [{ a: [0, 0, 1, 2] }, {}], false],
  ["check surplus id", "checkMeasurements", [{}, { a: [64, 128] }], false],
  [
    "check wrong id same count",
    "checkMeasurements",
    [{ a: [0, 0, 1, 2] }, { b: [64, 128] }],
    false,
  ],
  [
    "check array-like object",
    "checkMeasurements",
    [{ a: [0, 0, 1, 2] }, { a: { 0: 64, 1: 128, length: 2 } }],
    false,
  ],
  [
    "check short array",
    "checkMeasurements",
    [{ a: [0, 0, 1, 2] }, { a: [64] }],
    false,
  ],
  [
    "check long array",
    "checkMeasurements",
    [{ a: [0, 0, 1, 2] }, { a: [64, 128, 0] }],
    false,
  ],
  [
    "check width changed",
    "checkMeasurements",
    [{ a: [0, 0, 1, 2] }, { a: [65, 128] }],
    false,
  ],
  [
    "check height changed",
    "checkMeasurements",
    [{ a: [0, 0, 1, 2] }, { a: [64, 129] }],
    false,
  ],
];
async function moduleOf(source) {
  const js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ES2022,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  return import(
    `data:text/javascript;base64,${Buffer.from(js).toString("base64")}`
  );
}
function run(module, entry) {
  try {
    return module[entry[1]](...structuredClone(entry[2]));
  } catch (e) {
    return { error: e.name, message: e.message };
  }
}
function offset(source, p) {
  return (
    source
      .split("\n")
      .slice(0, p.line - 1)
      .reduce((n, s) => n + s.length + 1, 0) +
    p.column -
    1
  );
}
const observations = [];
for (const [file, data] of Object.entries(report.files)) {
  if (!file.endsWith("stated-measurements.ts")) continue;
  const original = await moduleOf(data.source);
  for (const c of cases) assert.deepEqual(run(original, c), c[3], c[0]);
  for (const m of data.mutants.filter((m) =>
    ["Survived", "NoCoverage"].includes(m.status),
  )) {
    const changed =
      data.source.slice(0, offset(data.source, m.location.start)) +
      `(${m.replacement})` +
      data.source.slice(offset(data.source, m.location.end));
    const mutant = await moduleOf(changed);
    const differences = cases.flatMap((c) => {
      const actual = run(mutant, c);
      return JSON.stringify(actual) === JSON.stringify(c[3])
        ? []
        : [{ case: c[0], expected: c[3], actual }];
    });
    assert(differences.length, `No distinction for ${m.id}`);
    observations.push({ file, id: m.id, differences });
  }
}
await fs.writeFile(
  `${root}/probes.json`,
  JSON.stringify(
    { originalExpectations: cases.length, observations },
    null,
    2,
  ) + "\n",
);
console.log(
  JSON.stringify({
    originalExpectations: cases.length,
    distinguished: observations.length,
    differences: observations.reduce((n, o) => n + o.differences.length, 0),
  }),
);
```

## Validation

Build, typecheck, lint and full `npm run verify` passed. Related fast tests
passed 752 tests in 66 files (7.75 seconds). The final verification explicitly
uses `UNIT_TEST_BUDGET_SECONDS=60`: 1,733 fast tests in 211 files, 13.5 seconds
against the 60-second budget. The shell inherited 120 seconds on the first pass. Report-extracted scripts reproduce counts, classes, all 223 source/test
hashes, execution witnesses and probe observations. Earlier mutation recounts
remain unchanged. Formatting, local links, evidence line limits and diff checks
passed. No affected sketch scorer, drawing change, pictures or browser tests.
The overall research remains incomplete; relation slices, cheaper mutation modes,
controlled interactions and the final readable recommendation remain pending.
