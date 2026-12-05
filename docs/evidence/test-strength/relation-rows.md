# Stated-relation row compiler mutation baseline

Fresh partial relation-group measurement on 5 December 2026. No production
code, tests, checker bands, CI thresholds or weekly mutation settings changed.

## Results

Source revision: a0a5a5e05ddd069d0027d4ed1569cac4c4dadd44. Both suites ran through
`vitest.all.config.ts`, with per-test coverage, four workers, static mutants
enabled and a 20,000 ms additional timeout allowance. Two static mutants were
generated. The initial pass ran 886 tests in 122 seconds. External wall time
was **297.18 seconds** (4 min 57.18 s); Stryker reported 4 min 55 s internally.
Node 24.12.0, Linux, 22 logical CPUs. Typecheck, lint and related tests overlapped
the run; this is observed cost, not an isolated benchmark or the cheaper-mode study.

| Module                                | Mutants | Killed | Timed out | Survived | No coverage |  Score |
| ------------------------------------- | ------: | -----: | --------: | -------: | ----------: | -----: |
| `src/layout/relations/stated-rows.ts` |     143 |    134 |         0 |        8 |           1 | 93.71% |

Score is (killed + timed out) / generated. No ignored mutants, compile errors
or runner errors occurred. Fresh relation coverage increases from six modules
to seven; measured mutation groups remain three of four. Reviewed undetected
mutants increase from 203 to **212** (190 survivors and 22 without coverage).
Six earlier parser runner errors remain inconclusive. All fourteen previous
mutation slice recounts and source/test provenance checks remain unchanged.

## Manual review

| Equivalent | Untested branch | Snapshot/exact value | Missing oracle | Unread message | Total |
| ---------: | --------------: | -------------------: | -------------: | -------------: | ----: |
|          0 |               1 |                    0 |              7 |              1 |     9 |

Every replacement was read with its source and Stryker execution witnesses.
No new production bug was found. The original implementation passes all
**60 explicit probe expectations**. The nine undetected mutants differ in
**104 mutant/case observations**; every mutant has a distinguishing probe.

- **Missing oracle:** IDs 7 and 9 erase the outer or inner linear tag; each
  has 71 execution witnesses. The geometric properties compute slack using
  an `else` for linear rows, so an empty tag leaves their arithmetic unchanged.
  The row compiler's immediate consumer also dispatches with an `else` arm.
  ID 41 erases the minimum-relation tag despite 120 execution witnesses; the
  direct relation property measures facing-edge gap without reading the tag.
- **Missing oracle:** ID 55 erases the align role. The align property reads
  anchor slack, while the exact origin assertion covers between only.
  ID 88 erases the spacing minimum tag without changing facing-gap slack.
  IDs 121 and 116 erase or overwrite the preferred row tier, with 72 and
  222 execution witnesses. The exact origin assertion uses required strength;
  no independent assertion protects the preferred/conditional pairing.
- **Untested branch:** ID 110 disables the missing-size guard (47 execution
  witnesses). A missing measured box yields a TypeError instead of the intended
  Error. Existing tests call the helper with complete measurements.
- **Unread message:** ID 112 empties that missing-size error message. No test
  executes the error arm, so there is no execution witness. The two missing-box
  probes distinguish both this replacement and ID 110. This class has one member.

The seven tag/tier replacements are semantic strings, **not** unread diagnostic
messages. Their consequences at the compiler boundary are observable, so they
are not classified as equivalent merely because current consumers accept them.
This review does not establish a public layout failure for malformed tags.
The missing-size probes are helper-input probes; they do not show that a public
entry point supplies incomplete measurements.

The direct geometry properties kill most coefficient, sign, axis and node-order
mutants. This slice instead exposes unchecked row representation and provenance.
No survivor here is explained by an exact assertion replacing a property: the
exact origin assertion is useful, but covers only required between rows.
For follow-up, extend fast-check over relation kind, strength and row metadata,
keeping the independent geometric equations. Assert tag validity and the tier
mapping independently of the producer; use MC/DC for changed compound guards.
Do not replace useful exact origin checks or add thresholds based on this slice.

## Reproduction

Run from the repository root with locked dependencies. Save the scripts below
at the stated cache paths first. Raw configuration, report, external timing,
environment, 221 source/test hashes, manual review list, execution witnesses,
probes, before/after measures and validation logs remain in the ignored cache.

```sh
npm run build
mkdir -p .cache/test-strength/relation-rows
python3 - <<'PYBASE'
import hashlib,json,pathlib,subprocess
root=pathlib.Path('.cache/test-strength/relation-rows')
files=[pathlib.Path('src/layout/relations/stated-rows.ts')]
files+=sorted(pathlib.Path('test/unit').rglob('*.test.ts'))
(root/'baseline.json').write_text(json.dumps({
 'sourceRevision':subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip(),
 'sourceTestHashes':{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
},indent=2)+'\n')
PYBASE
/usr/bin/time -p -o .cache/test-strength/relation-rows/time.txt \
  npx stryker run --mutate 'src/layout/relations/stated-rows.ts' \
  --reporters clear-text,json --coverageAnalysis perTest \
  --concurrency 4 --timeoutMS 20000 \
  > .cache/test-strength/relation-rows/run.log 2>&1
cp reports/mutation/mutation.json .cache/test-strength/relation-rows/mutation.json
python3 .cache/test-strength/relation-rows/summarize.py
python3 .cache/test-strength/relation-rows/review.py
python3 .cache/test-strength/relation-rows/summarize.py
node .cache/test-strength/relation-rows/probes.mjs
```

The actual run used an ignored config copy with these options and JSON output
directed to this slice. Manual ids apply to the saved report; inspect exact
replacements before reusing the review script with a new run.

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
"""Manual source and execution-witness review; ids belong to this report."""
import json,pathlib
root=pathlib.Path(__file__).parent
reasons={
 '112':('message text no test reads','Missing-size error arm is uncovered. Its empty message is distinguished on an absent measured box; no existing test executes or reads this diagnostic.'),
 '7':('missing oracle','Linear outer kind becomes empty. Geometric slack properties treat any non-difference row as linear and never assert this discriminant; downstream compilation also uses an else arm.'),
 '9':('missing oracle','Inner linear-row kind becomes empty without changing coefficients or slack. Covered geometry properties and consumers do not independently assert this tag.'),
 '41':('missing oracle','The minimum difference kind becomes empty. The direct relation property asserts gap slack, which does not read kind; 120 covering tests fail to distinguish this tag.'),
 '55':('missing oracle','Align role becomes empty. Direct align properties assert anchor slack, while the exact origin test uses between only. No independent align-role assertion catches it.'),
 '88':('missing oracle','Spacing minimum kind becomes empty. The facing-gap property reads coefficients and spacing role but not the minimum relation tag.'),
 '110':('untested branch','Missing measured box is absent from the test inputs. Disabling its guard yields a TypeError instead of the intended missing-size Error.'),
 '121':('missing oracle','Preferred tier becomes empty. Seventy-two covering executions do not assert that preferred rows are conditional; the direct origin assertion uses required strength only.'),
 '116':('missing oracle','All rows become authored, including preferred rows. The decision has 222 execution witnesses but no independent preferred-strength/tier assertion.'),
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
const root = ".cache/test-strength/relation-rows";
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
const cases = [];
const sizes = new Map([
  ["a", [1, 2]],
  ["b", [3, 4]],
  ["c", [5, 6]],
]);
const gapOf = (axis) => (axis === "x" ? 7 : 9);
const hint = (h) => ({
  path: "h",
  origin: "stated",
  strength: "required",
  ...h,
});
function add(name, h, expected, boxes = sizes) {
  cases.push([name, (m) => m.statedRows(hint(h), boxes, gapOf), expected]);
}
const origin = (axis, role, strength = "required") => ({
  path: "h",
  strength,
  tier: strength === "required" ? "authored" : "conditional",
  axis,
  role,
  origin: "authored",
});
function diff(
  axis,
  role,
  from,
  to,
  gap,
  kind = "minimum",
  id = 0,
  strength = "required",
) {
  return {
    kind: "difference",
    origin: origin(axis, role, strength),
    relation: { from, to, kind, gap, size: from, id: `h#${id}` },
  };
}
function linear(axis, role, terms, constant, id = 0, strength = "required") {
  return {
    kind: "linear",
    row: {
      kind: "linear",
      terms: terms.map(([variable, coefficient]) => ({
        variable,
        coefficient,
      })),
      constant,
    },
    id: `h#${id}`,
    origin: origin(axis, role, strength),
  };
}
for (const strength of ["required", "preferred"])
  for (const side of ["right", "left", "above", "below"])
    for (const exact of [false, true])
      for (const gap of [undefined, 0, 2]) {
        const axis = ["right", "left"].includes(side) ? "x" : "y";
        const after = ["right", "below"].includes(side);
        add(
          `relation ${strength} ${side} ${exact} ${gap}`,
          { kind: "relation", node: "a", of: "b", side, exact, gap, strength },
          [
            diff(
              axis,
              "relation",
              after ? "b" : "a",
              after ? "a" : "b",
              gap ?? gapOf(axis),
              exact ? "equal" : "minimum",
              0,
              strength,
            ),
          ],
        );
      }
for (const axis of ["x", "y"])
  for (const anchor of ["start", "centre", "end"]) {
    // Unequal sizes differ by exactly 128 ticks on both axes.
    const delta = anchor === "start" ? 0 : anchor === "end" ? -256 : -128;
    add(
      `align ${axis} ${anchor}`,
      { kind: "align", nodes: ["a", "b"], same: axis, anchor },
      [
        linear(
          axis,
          "align",
          [
            ["b", 2],
            ["a", -2],
          ],
          delta,
        ),
      ],
    );
  }
for (const axis of ["x", "y"]) {
  add(
    `spacing ${axis}`,
    { kind: "equalSpacing", nodes: ["a", "b", "c"], axis },
    [
      diff(axis, "spacing-minimum", "a", "b", gapOf(axis), "minimum", 0),
      diff(axis, "spacing-minimum", "b", "c", gapOf(axis), "minimum", 1),
      linear(
        axis,
        "spacing",
        [
          ["a", -1],
          ["b", 2],
          ["c", -1],
        ],
        -128,
        2,
      ),
    ],
  );
  // k=1,n=3; widths/heights in ticks: 2*a+b-3*c = -640.
  add(
    `between ${axis}`,
    { kind: "between", node: "c", of: ["a", "b"], at: [1, 3], axes: [axis] },
    [
      linear(
        axis,
        "between",
        [
          ["c", 6],
          ["a", -4],
          ["b", -2],
        ],
        -640,
      ),
    ],
  );
  add(
    `missing ${axis}`,
    { kind: "align", nodes: ["a", "b"], same: axis, anchor: "centre" },
    { error: "Error", message: "No measured size for b" },
    new Map([["a", [1, 2]]]),
  );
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

Build, typecheck and lint passed. Related tests passed 728 fast tests in 65
files (7.50 seconds). Report-extracted replay reproduces counts, classes,
all 221 source/test hashes, execution witnesses and all probe observations.
Formatting, local evidence links, evidence line limits and diff checks passed.
Full verify is not due in iteration 10; iteration 9 passed it and separately
confirmed the explicit 60-second unit budget. No affected sketch scorer,
drawing change, pictures or browser tests.

Research remains incomplete: remaining relation slices, cheaper mutation modes,
controlled interactions, checker/relation assertion sampling and the final
readable summary/recommendation are pending.
