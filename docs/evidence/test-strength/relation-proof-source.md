# Proof-source preservation mutation baseline

Fresh partial relation-group run on 5 December 2026. Production code, tests,
checker thresholds and weekly mutation settings are unchanged.

## Run and results

Source revision: `76c32080ec45d3da8571691e2a9efd832df1355f`.
Both suites ran through `vitest.all.config.ts`, with per-test coverage, four
workers, static mutants enabled and a 20,000 ms timeout allowance. No static
mutants were generated. The initial run passed 881 tests in 124 seconds.
External wall time was **163.80 seconds (2 min 43.80 s)**; Stryker reported
2 min 41 s internally. Node 24.12.0, Linux, 22 logical CPUs. Typecheck, lint
and related tests overlapped the run; this is observed cost, not an isolated
benchmark or a cheaper-mode comparison.

| Module                   | Mutants | Killed | Timed out | Survived | No coverage |  Score |
| ------------------------ | ------: | -----: | --------: | -------: | ----------: | -----: |
| `stated-proof-source.ts` |      58 |     51 |         0 |        6 |           1 | 87.93% |

Path: `src/layout/relations/`. Score is killed / generated here; there are no
ignored mutants, compile errors or runner errors. Fresh relation coverage
increases from four modules to five. Complete mutation groups remain three of
four. Reviewed undetected mutants rise from 192 to **199** (179 survivors and
twenty without coverage); the six parser runner errors remain inconclusive.
All twelve prior mutation slice recounts and provenance checks are unchanged.
Historical proof-source counts were 51 killed, six survived and one uncovered;
these matching totals are now measured again on current code and reviewed.

## Manual survivor classes

| Equivalent | Untested branch | Snapshot/exact value | Missing oracle | Unread message | Total |
| ---------: | --------------: | -------------------: | -------------: | -------------: | ----: |
|          0 |               5 |                    0 |              2 |              0 |     7 |

Every undetected replacement was read with its source and execution witnesses.
All seven differ from the original in focused probes. No new production bug
was found. Representative cases:

- IDs 4 and 5 replace each recorded lane with null or an empty object. Populated
  lanes execute in existing contradiction tests, but checking rows, status or
  solver/checker agreement does not independently establish that the recorded
  source retains lane ids and member order. The source-object expectation and
  mutable-array test in `stated-certificate.test.ts` use empty lanes. This is
  a missing preservation oracle, rather than an exact assertion that should
  be deleted. An independently expected nonempty lane record distinguishes both.
- IDs 35 and 39 remove the left or right primitive-type guard. Comparing `3`
  with an empty object, in the corresponding order, becomes true because both
  have no enumerable entries. ID 34 also permits a null/object comparison to
  throw. Existing malformed certificate cases have earlier shape rejection or
  other differing source keys, so these precise partitions remain untested.
- IDs 45 and 47 skip or reverse the array/object mismatch rejection. Empty
  array versus empty object, and `[1]` versus an object with key `0` and value
  `1`, become equal. ID 47 is uncovered: existing tests never reach that return.
  Lack of execution is not equivalence; the original rejects all three probes.

The replay checks **23 original expectations**, then distinguishes seven mutants
in **16 mutant/case observations**. It checks source detachment as well as
content, certificate packaging and both directions of mismatching values.
These are finite helper-boundary examples, not generated properties, a public
certificate exploit, or complete MC/DC. The original satisfies every expectation.
A follow-up should use fast-check to preserve nonempty lane ids, membership and
order independently of the producer, and partition plain JSON values by type
and array shape. Compound guards need MC/DC pairs as the author requires.
No threshold or test rewrite is proposed before the remaining research.

## Reproduction and raw files

With locked dependencies installed, run from the repository root:

```sh
npm run build
mkdir -p .cache/test-strength/relation-proof-source
python3 - <<'PYBASE'
import hashlib, json, pathlib, subprocess
root = pathlib.Path('.cache/test-strength/relation-proof-source')
files = [pathlib.Path('src/layout/relations/stated-proof-source.ts')]
files += sorted(pathlib.Path('test/unit').rglob('*.test.ts'))
baseline = {'sourceRevision': subprocess.check_output(
    ['git', 'rev-parse', 'HEAD'], text=True).strip(),
    'sourceTestHashes': {str(p): hashlib.sha256(p.read_bytes()).hexdigest()
                         for p in files}}
(root / 'baseline.json').write_text(json.dumps(baseline, indent=2)+'\n')
PYBASE
/usr/bin/time -p -o .cache/test-strength/relation-proof-source/time.txt \
  npx stryker run --mutate 'src/layout/relations/stated-proof-source.ts' \
  --reporters clear-text,json --coverageAnalysis perTest \
  --concurrency 4 --timeoutMS 20000 \
  > .cache/test-strength/relation-proof-source/run.log 2>&1
cp reports/mutation/mutation.json .cache/test-strength/relation-proof-source/mutation.json
python3 .cache/test-strength/relation-proof-source/summarize.py
python3 .cache/test-strength/relation-proof-source/review.py
python3 .cache/test-strength/relation-proof-source/summarize.py
node .cache/test-strength/relation-proof-source/probes.mjs
```

The actual run used an ignored config copy with these options and its JSON
output directed into the cache. Both inherit the unchanged weekly config's
`vitest.all.config.ts`. Save the complete scripts below at the named cache
paths before replay. Manual ids apply to this report; inspect newly generated
replacements before reusing classifications. Raw report, config, timing,
environment, 221 source/test hashes, before/after measures, manual list,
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
"""Manual classifications for this report's seven undetected mutants."""
import json
import pathlib
root = pathlib.Path(__file__).parent
reasons = {
 '4': ('missing oracle', 'Populated lanes execute, but replacing each recorded lane with null still passes. Existing lane contradiction tests check rows/status or shared checker agreement, not preservation of lane ids and members.'),
 '5': ('missing oracle', 'Replacing every recorded lane with an empty object survives populated-lane tests. The exact source assertion and detached-source test use empty lanes; no independent populated-lane preservation assertion exists.'),
 '34': ('untested branch', 'The weakened left operand guard accepts a scalar against an empty object and throws on null versus an object. Existing certificate shape checks and mismatching source keys conceal these partitions.'),
 '35': ('untested branch', 'Removing the left typeof guard accepts 3 versus an empty object: both have no enumerable entries. This asymmetric primitive/object pair is absent.'),
 '39': ('untested branch', 'Removing the right typeof guard accepts an empty object versus 3. Existing malformed-source cases have other mismatches; the reverse primitive/object pair is absent.'),
 '45': ('untested branch', 'Removing the array/object shape guard accepts empty array versus empty object, or an array versus an object with matching numeric keys. No matching-key shape mismatch is supplied.'),
 '47': ('untested branch', 'The array/object mismatch return has no execution witness. Returning true accepts empty arrays versus objects and matching numeric-key objects; the original rejects each.'),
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
import { pathToFileURL } from "node:url";
import path from "node:path";
const root = ".cache/test-strength/relation-proof-source";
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
const input = {
  boxes: { a: [0, 0, 2, 4] },
  direction: "down",
  rankGap: 64,
  crossGap: 32,
  lanes: [{ id: "first", nodes: ["a"], lead: 9, trail: 8 }],
  pins: [{ node: "a", at: [1, 2], path: "pin" }],
  sameRank: [
    { nodes: ["a", "b"], path: "hard", strength: "required" },
    { nodes: ["a", "c"], path: "soft", strength: "preferred" },
  ],
};
const hints = [
  {
    kind: "align",
    nodes: ["a", "b"],
    same: "x",
    anchor: "start",
    path: "h1",
    strength: "required",
    origin: "stated",
  },
  {
    kind: "align",
    nodes: ["a", "c"],
    same: "y",
    anchor: "end",
    path: "h2",
    strength: "preferred",
    origin: "stated",
  },
];
const expected = {
  direction: "down",
  rankGap: 64,
  crossGap: 32,
  lanes: [{ id: "first", nodes: ["a"] }],
  pins: input.pins,
  sameRank: [input.sameRank[0]],
  hints: [hints[0]],
  policy: {
    ticksPerUnit: 64,
    sizeRounding: "ceil",
    pinAnchor: "exact-centre",
    sameRankAnchor: "leading-edge",
    centreEncoding: "doubled",
    laneGap: 0,
    emptyLaneExtent: 32,
  },
};
const cases = [
  [
    "proof includes only hard facts",
    (m) => m.proofSource(structuredClone(input), structuredClone(hints)),
    expected,
  ],
  [
    "certificate stores source",
    (m) =>
      m.sourceCertificate(
        structuredClone(input),
        structuredClone(hints),
        "y",
        [],
      ),
    {
      model: "concept-map/stated-relations/grid-1-64/v2",
      axis: "y",
      source: expected,
      sizes: { a: [128, 256] },
      rows: [],
    },
  ],
  [
    "detached arrays",
    (m) => {
      const i = structuredClone(input),
        h = structuredClone(hints),
        s = m.proofSource(i, h);
      i.lanes[0].nodes.push("z");
      i.pins[0].at[0] = 99;
      i.sameRank[0].nodes.push("z");
      h[0].nodes.push("z");
      return s;
    },
    expected,
  ],
  ...[
    ["equal scalar", 3, 3, true],
    ["unequal scalar", 3, 4, false],
    ["nulls", null, null, true],
    ["left null", null, {}, false],
    ["right null", {}, null, false],
    ["left scalar", 3, {}, false],
    ["right scalar", {}, 3, false],
    ["equal nested", { a: [1, { b: 2 }] }, { a: [1, { b: 2 }] }, true],
    ["reordered", { a: 1, b: 2 }, { b: 2, a: 1 }, true],
    ["unequal nested", { a: [1, { b: 2 }] }, { a: [1, { b: 3 }] }, false],
    ["extra right", { a: 1 }, { a: 1, b: 2 }, false],
    ["extra left", { a: 1, b: 2 }, { a: 1 }, false],
    ["wrong key", { a: 1 }, { b: 1 }, false],
    ["array versus object", [], {}, false],
    ["object versus array", {}, [], false],
    ["array-like keys", [1], { 0: 1 }, false],
    ["equal empty objects", {}, {}, true],
    ["equal empty arrays", [], [], true],
    ["array length", [1], [1, 2], false],
    ["array order", [1, 2], [2, 1], false],
  ].map(([name, a, b, v]) => [name, (m) => m.sameProofSource(a, b), v]),
];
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
    const replacement = m.replacement.startsWith("{")
      ? m.replacement
      : `(${m.replacement})`;
    const mutant = await moduleOf(
      d.source.slice(0, offset(d.source, m.location.start)) +
        replacement +
        d.source.slice(offset(d.source, m.location.end)),
    );
    const differences = cases.flatMap((c) => {
      const actual = run(mutant, c);
      return JSON.stringify(actual) === JSON.stringify(c[2])
        ? []
        : [{ case: c[0], expected: c[2], actual }];
    });
    assert(differences.length, `No distinction for ${m.id}`);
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
    differences: observations.reduce((s, o) => s + o.differences.length, 0),
  }),
);
```

## Validation

Build, typecheck and lint passed. Related fast tests passed 723 tests in
64 files (8.35 seconds). Report-extracted scripts reproduce counts, classes,
all 221 source/test hashes, execution witnesses and probe observations exactly.
Formatting, local links, evidence line limits and diff checks passed. Full
verification is not due in iteration 8; iteration 6 recorded its latest pass.
No affected sketch scorer, drawing change, pictures or browser tests.
The overall research remains incomplete: remaining relation slices, cheaper
mutation modes, controlled interactions, checker/relation assertion sampling
and the final readable recommendation remain pending.
