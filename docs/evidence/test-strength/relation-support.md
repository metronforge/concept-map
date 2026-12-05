# Relation proof-support mutation baseline

Fresh partial relation-group measurement on 5 December 2026. No production
code, tests, checker bands, CI thresholds or weekly mutation settings changed.

## Results

Source revision: c34246061e974779c1acc5f24d9b22afbf5b6c77. Both suites ran through `vitest.all.config.ts`,
with per-test coverage, four workers, static mutants enabled and a 20,000 ms
additional timeout allowance. One static mutant was generated. The initial
pass ran 881 tests in 132 seconds. External wall time was **484.98 seconds**
(8 min 4.98 s); Stryker reported 8 min 3 s internally. Node 24.12.0, Linux,
22 logical CPUs. Verification and related tests overlapped the run; this is
observed cost, not an isolated benchmark or the requested cheaper-mode study.

| Module                                   | Mutants | Killed | Timed out | Survived | No coverage |  Score |
| ---------------------------------------- | ------: | -----: | --------: | -------: | ----------: | -----: |
| `src/layout/relations/stated-support.ts` |      67 |     52 |        11 |        3 |           1 | 94.03% |

Score is (killed + timed out) / generated. There were no ignored mutants,
compile errors or runner errors. Timeouts are detected by Stryker's definition;
they are **not** asserted output mismatches. All eleven occur in `deferChoices`,
where altered selection or progress can prevent the caller's relaxation loop
from terminating. No survivor in this run changes that helper.

Fresh relation coverage increases from five modules to six; complete mutation
groups remain three of four. Reviewed undetected mutants rise from 199 to
**203** (182 survivors and 21 without coverage). Six earlier parser runner
errors remain inconclusive. All thirteen prior mutation slice recounts and
provenance checks are unchanged.

## Manual review

| Equivalent | Untested branch | Snapshot/exact value | Missing oracle | Unread message | Total |
| ---------: | --------------: | -------------------: | -------------: | -------------: | ----: |
|          0 |               4 |                    0 |              0 |              0 |     4 |

Every replacement was read with its source and Stryker execution witnesses.
All four are classified as missing input partitions, rather than by mutator
kind. No new production bug was found.

- ID 42 (`StringLiteral`, line 41, uncovered) changes the kind of a source
  equality to an empty string. No test executes that nonzero source-equality
  weight arm. A signed pin or source-equality weight distinguishes it.
- ID 39 (`ConditionalExpression`, line 40, survived) forces that same arm off.
  Fifty tests cover the decision without distinguishing source-row indices
  from caller-row indices. Nonzero weights on source indices expose a negative
  caller-row index. Branch execution alone does not test the index boundary.
- IDs 45 and 47 (`MethodExpression` / `ConditionalExpression`, line 50, survived)
  keep every row instead of excluding `@origin`. Both have 210 execution
  witnesses. Nonzero origin bound or equality weights distinguish the output;
  the covering tests do not establish this partition.

The probes assert **35 original expectations**: 24 lane/separation selection
cases, seven individual bound indices and four equality indices. The four
mutants differ in **eleven mutant/case observations** (2, 3, 3 and 3 respectively).
Expected row ids, kinds, weights and reverse flags are stated independently of
the support mapper. Zero weights on surrounding rows also test their exclusion.

These are helper-boundary indexing probes. Their synthetic weight vectors are
not claimed to be valid contradiction certificates or outputs that the current
solver actually generates. The origin-only vectors deliberately test exclusion;
no public layout failure follows from them. A follow-up should use fast-check
for supported witness/index partitions and check generated certificates against
independently reconstructed source rows. Establish producer reachability before
prioritizing a direct origin-row test. Use MC/DC for changed compound guards;
no such test or guard is added here.

## Reproduction

Run from the repository root with locked dependencies. Save the three scripts
below at the stated cache paths before running them. The actual run used an
ignored config copy with the same options and JSON output directed to this
slice; the committed weekly configuration remains unchanged.

```sh
npm run build
mkdir -p .cache/test-strength/relation-support
python3 - <<'PYBASE'
import hashlib,json,pathlib,subprocess
root=pathlib.Path('.cache/test-strength/relation-support')
files=[pathlib.Path('src/layout/relations/stated-support.ts')]
files+=sorted(pathlib.Path('test/unit').rglob('*.test.ts'))
(root/'baseline.json').write_text(json.dumps({
 'sourceRevision':subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip(),
 'sourceTestHashes':{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
},indent=2)+'\n')
PYBASE
/usr/bin/time -p -o .cache/test-strength/relation-support/time.txt \
  npx stryker run --mutate 'src/layout/relations/stated-support.ts' \
  --reporters clear-text,json --coverageAnalysis perTest \
  --concurrency 4 --timeoutMS 20000 \
  > .cache/test-strength/relation-support/run.log 2>&1
cp reports/mutation/mutation.json .cache/test-strength/relation-support/mutation.json
python3 .cache/test-strength/relation-support/summarize.py
python3 .cache/test-strength/relation-support/review.py
python3 .cache/test-strength/relation-support/summarize.py
node .cache/test-strength/relation-support/probes.mjs
```

Manual ids apply to this report; inspect replacements before reusing them for
a new run. Raw configuration, report, timing, environment, 221 source/test
hashes, manual list, execution witnesses, probes, before/after measures and
validation logs stay in `.cache/test-strength/relation-support/`.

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
"""Manual review of this run's four undetected replacements."""
import json,pathlib
root=pathlib.Path(__file__).parent
reasons={
 '42': ('untested branch', 'No test executes the nonzero source-equality row arm. A signed weight on a pin or source equality must produce kind equality; this replacement instead emits an empty kind.'),
 '39': ('untested branch', 'Fifty covering tests do not distinguish the source-row arm from the caller-row arm. Nonzero weights on origin, pin or source equality indices expose the negative caller-row index when this decision is forced false.'),
 '45': ('untested branch', 'The helper executes in 210 tests, but returning unfiltered rows survives. Nonzero origin bound/equality weights expose the missing exclusion. The probes target internal witness inputs, not a claimed public exploit.'),
 '47': ('untested branch', 'The filter executes in 210 tests without distinguishing its false outcome. Keeping an origin row with a nonzero weight changes the returned support. Existing executions do not establish this input partition.'),
}
review=json.loads((root/'review-candidates.json').read_text())
assert {m['id'] for m in review}==reasons.keys()
for m in review:m['classification'],m['reason']=reasons[m['id']]
(root/'survivors.json').write_text(json.dumps(review,indent=2)+'\n')
```

### `probes.mjs`

```js
import fs from "node:fs/promises";
import ts from "typescript";
import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";
const root = ".cache/test-strength/relation-support";
const report = JSON.parse(await fs.readFile(`${root}/mutation.json`, "utf8"));
async function moduleOf(source) {
  const js = ts
    .transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.ES2022,
        target: ts.ScriptTarget.ES2022,
      },
    })
    .outputText.replace(
      /from "([.][^"]+)"/g,
      (_, p) =>
        `from "${pathToFileURL(path.resolve("dist/layout/relations", p)).href}"`,
    );
  return import(
    `data:text/javascript;base64,${Buffer.from(js).toString("base64")}`
  );
}
const row = (id, origin = "engine") => ({
  id,
  origin,
  path: id,
  axis: "x",
  role: "separation",
  tier: "conditional",
  strength: "preferred",
  kind: "bound",
  weight: "1/1",
});
const cases = [];
for (const flag of [false, true])
  for (const ids of [
    [],
    ["separation:a:b"],
    ["lane:a:b"],
    ["lane:a:b", "separation:a:b"],
    ["other"],
    ["lane:a:b", "lane:c:d"],
  ])
    for (const origin of ["engine", "structural"]) {
      const support = ids.map((id) => row(id, origin));
      const padding = support.filter(
        (r) => origin === "engine" && r.id.startsWith("lane:"),
      );
      const chosen = padding.length
        ? padding
        : flag
          ? support.filter((r) => r.id.startsWith("separation:"))
          : [];
      cases.push([
        `defer ${flag} ${origin} ${ids}`,
        (m) => {
          const deferred = new Set(["kept"]);
          const result = m.deferChoices(support, deferred, flag);
          return { result, ids: [...deferred] };
        },
        {
          result: chosen.length > 0,
          ids: ["kept", ...chosen.map((r) => r.id)],
        },
      ]);
    }
// Explicit normalized edge order: origin +/-; pin +/-; equal +/-; minimum.
const origin = (id) => ({
  path: `path:${id}`,
  axis: "x",
  role: "relation",
  origin: "authored",
  tier: "authored",
  strength: "required",
});
const model = {
  system: {
    variables: [
      { id: "@origin", size: 0 },
      { id: "a", size: 1 },
      { id: "b", size: 2 },
    ],
    anchors: [
      { id: "@origin", variable: "@origin", position: 0 },
      { id: "pin", variable: "a", position: 1 },
    ],
    relations: [
      { id: "eq", from: "a", to: "b", kind: "equal", gap: 2 },
      { id: "min", from: "a", to: "b", kind: "minimum", gap: 1 },
    ],
  },
  rows: [{ terms: [{ variable: "a", coefficient: 1 }], constant: 0 }],
  relationOrigins: new Map(
    ["@origin", "pin", "eq", "min"].map((id) => [id, origin(id)]),
  ),
  rowOrigins: [origin("linear")],
  rowIds: ["linear"],
};
const q = (n) => ({ numerator: BigInt(n), denominator: 1n });
for (let k = 0; k < 7; k++) {
  const id = ["@origin", "@origin", "pin", "pin", "eq", "eq", "min"][k];
  const expected =
    id === "@origin"
      ? []
      : [
          {
            ...origin(id),
            id,
            kind: "bound",
            weight: "2/1",
            ...([1, 3, 5].includes(k) ? { reverse: true } : {}),
          },
        ];
  cases.push([
    `bound ${k}`,
    (m) =>
      m.supportOf(model, {
        bounds: Array.from({ length: 7 }, (_, i) => q(i === k ? 2 : 0)),
        equalities: Array.from({ length: 4 }, () => q(0)),
      }),
    expected,
  ]);
}
for (let k = 0; k < 4; k++) {
  const id = ["@origin", "pin", "eq", "linear"][k];
  cases.push([
    `equality ${k}`,
    (m) =>
      m.supportOf(model, {
        bounds: Array.from({ length: 7 }, () => q(0)),
        equalities: Array.from({ length: 4 }, (_, i) => q(i === k ? -3 : 0)),
      }),
    id === "@origin"
      ? []
      : [{ ...origin(id), id, kind: "equality", weight: "-3/1" }],
  ]);
}
function offset(s, p) {
  return (
    s
      .split("\n")
      .slice(0, p.line - 1)
      .reduce((n, l) => n + l.length + 1, 0) +
    p.column -
    1
  );
}
function run(m, c) {
  try {
    return c[1](m);
  } catch (e) {
    return { error: e.name, message: e.message };
  }
}
const observations = [];
for (const [file, d] of Object.entries(report.files)) {
  const original = await moduleOf(d.source);
  for (const c of cases) assert.deepEqual(run(original, c), c[2], c[0]);
  for (const m of d.mutants.filter((m) =>
    ["Survived", "NoCoverage"].includes(m.status),
  )) {
    const mutant = await moduleOf(
      d.source.slice(0, offset(d.source, m.location.start)) +
        (m.replacement.startsWith("{") ? m.replacement : `(${m.replacement})`) +
        d.source.slice(offset(d.source, m.location.end)),
    );
    const differences = cases.flatMap((c) => {
      const actual = run(mutant, c);
      return JSON.stringify(actual) === JSON.stringify(c[2])
        ? []
        : [{ case: c[0], expected: c[2], actual }];
    });
    observations.push({ id: m.id, file, differences });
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
    observations: observations.map((o) => ({
      id: o.id,
      differences: o.differences.length,
    })),
  }),
);
```

## Validation

Full `npm run verify` passed, including typecheck and lint. It inherited an
existing 120-second unit budget; a separate `UNIT_TEST_BUDGET_SECONDS=60 npm test`
passed all 1,733 fast tests in 14.1 seconds. Related tests passed 723 tests in
64 files (9.44 seconds). Report-extracted replay reproduces counts, manual
classes, all 221 source/test hashes, execution witnesses and probe observations.
Formatting, evidence links, line limits and diff checks passed. No affected
sketch scorer, drawing change, pictures or browser tests. Research remains
incomplete: remaining relation slices, cheaper mutation modes, controlled
interactions, survivor assertion sampling and the final recommendation are pending.
