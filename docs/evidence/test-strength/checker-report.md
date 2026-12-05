# Full report and defect-description mutation baseline

Fresh partial checker rerun on 5 December 2026. This adds `report.ts` to the
five previously measured checker modules. Production code, tests, checker
thresholds and weekly mutation settings are unchanged.

## Run and results

Measured revision: `b77de772` (the complete hash is saved in `baseline.json`).
Both suites ran through `vitest.all.config.ts`, with per-test coverage, four
workers and a 20,000 ms timeout allowance. Static mutants were enabled; none
were generated. The initial run passed 943 selected tests in about 135 seconds.
External wall time was **242.97 seconds (4 min 2.97 s)**; Stryker reported
4 min 1 s internally. Node was 24.12.0 on Linux with 22 logical CPUs available.
Build finished before the mutation run. Typecheck, lint and related tests
overlapped it, so this is an observed cost, not an isolated benchmark.

| Module                        | Mutants | Killed | Timed out | Survived | No coverage |  Score |
| ----------------------------- | ------: | -----: | --------: | -------: | ----------: | -----: |
| `src/layout/stages/report.ts` |      60 |     50 |         0 |        9 |           1 | 83.33% |

Score is `(killed + timed out) / mutants`. No mutants were ignored or had
compile errors. Fresh checker coverage increases from five modules to six;
complete mutation groups remain two of four. Across all fresh reports, reviewed
undetected mutants increase from 86 to **96** (87 survivors and nine without
coverage). The historical report module had 43 mutants and 35 kills; the
new route descriptions are included here, so those old figures are not this
baseline. Earlier five slice recounts remain unchanged.

## Manual classification

Every undetected mutant was inspected against its source replacement, related
assertions and distinguishing probes. Classes describe the test gap, not the
mutator's name. The one uncovered replacement belongs to the disconnected-route
branch; being a string replacement alone does not classify it as an unread message.

| Module | Equivalent | Untested branch | Snapshot/exact value | Missing oracle | Unread message | Total |
| ------ | ---------: | --------------: | -------------------: | -------------: | -------------: | ----: |
| Report |          0 |               2 |                    0 |              2 |              6 |    10 |

Representative findings (ids belong only to this raw run):

- **Unread messages:** ids 12, 13, 14, 15 and 18 blank five contact-description
  prefixes. Tests assert contact arrays, but do not read these descriptions.
  Id 40 changes the displayed penetration magnitude from `-gap` to `+gap`;
  existing prefix matches do not check its sign. This is diagnostic text,
  not a changed numeric report or contact verdict.
- **Missing oracle:** ids 32 and 34 remove or bypass the contact-band filter.
  A tight contact is then listed among hard defects. Existing tests establish
  tight and defect bands in `check()`, but do not check that `describeDefects()`
  excludes the former. This is a missing consumer assertion, not missing
  execution of tight contacts in the geometric checker.
- **Untested branch:** id 54 always describes a route as empty after detached
  and penetrating cases have been excluded; id 59 blanks the disconnected
  message and has no coverage. `edge-routes.test.ts` checks the disconnected
  verdict, but calls the description only for a detached route. Its strict
  layout cases cover detached, penetrating and empty routes, leaving this
  final description branch untested.

There are no equivalent or snapshot-class cases to illustrate. The manual raw
list records file, line, mutator, status, replacement, class and reason for all
ten undetected mutants; none is classified by a string-literal heuristic.

## Independent probes and implications

The script below asserts 26 small consumer cases: an empty report, six
strength/holds combinations, seven contact categories at both bands, an overlap
and four route kinds. Three additional cases pass real drawings through
`check()` before describing a tight line contact, a defective line contact and
a disconnected route. All **29 original expectations pass**. All ten undetected
mutants differ, with **34 distinguishing mutant/case observations**. Consumer
cases are constructed reports; the three producer-backed cases establish that
the filter, sign and disconnected-message gaps also occur on checker output.
These counts are research probes, not added unit tests or corpus failure counts.

No production bug was found. Existing whole-report equality and scaling tests
help protect numeric reporting; exact expected values in `check.test.ts` also
supply independent small-case expectations. Neither kind of assertion checks
the separate description function automatically. This slice supports a later
property that descriptions include only hard contacts, plus route-description
coverage and an explicit diagnostic-magnitude expectation. It does not justify
rewriting correct numeric examples or imposing a mutation floor yet. Remaining
checker/relation runs, cheaper mutation modes and controlled hint interactions
are still pending before the final recommendation.

## Reproduction and raw files

Run from the repository root with locked dependencies installed. Save the two
complete scripts below as `summarize.py` and `probes.mjs` in
`.cache/test-strength/checker-report/` before invoking them.

```sh
npm run build
mkdir -p .cache/test-strength/checker-report
python3 - <<'PYBASE'
import hashlib, json, pathlib, subprocess
root = pathlib.Path('.cache/test-strength/checker-report')
files = [pathlib.Path('src/layout/stages/report.ts')]
files += sorted(pathlib.Path('test/unit').rglob('*.test.ts'))
baseline = {'sourceRevision': subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip(),
            'sourceTestHashes': {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}}
(root / 'baseline.json').write_text(json.dumps(baseline, indent=2) + '\n')
PYBASE
/usr/bin/time -p -o .cache/test-strength/checker-report/time.txt \
  npx stryker run --mutate 'src/layout/stages/report.ts' \
  --reporters clear-text,json --coverageAnalysis perTest \
  --concurrency 4 --timeoutMS 20000 \
  > .cache/test-strength/checker-report/run.log 2>&1
cp reports/mutation/mutation.json .cache/test-strength/checker-report/mutation.json
python3 .cache/test-strength/checker-report/summarize.py
node .cache/test-strength/checker-report/probes.mjs
```

The actual run used an ignored configuration copy with these same settings and
`jsonReporter.fileName` pointing directly to the cache report. Both commands
inherit the unchanged weekly configuration's all-suite Vitest config. Raw
report, config, timing, environment, 221 source/test hashes, manual review,
candidates, counts, classes, probes and validation logs stay in that folder.

The recount script verifies source equality and every saved hash, then extracts
review candidates. If a manual `survivors.json` exists, it validates classifications
and produces per-module class counts. On a fresh reproduction, inspect each
candidate and save the manually classified list; never infer classes from
mutator kind. The probes apply report replacements in memory against unchanged
built dependencies and assert correct original behavior before comparing mutants.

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

```javascript
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import assert from "node:assert/strict";
import { ResolvedMapSchema } from "../../../dist/schema.js";
const root = path.dirname(new URL(import.meta.url).pathname);
const report = JSON.parse(fs.readFileSync(path.join(root, "mutation.json")));
const file = "src/layout/stages/report.ts";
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
  let js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2023,
    },
  }).outputText;
  const base = pathToFileURL(path.resolve("dist/layout/stages/report.js"));
  js = js.replace(
    /from (["'])(\.[^"']+)\1/g,
    (_, q, relative) => `from ${q}${new URL(relative, base).href}${q}`,
  );
  return import(
    "data:text/javascript;base64," + Buffer.from(js).toString("base64")
  );
}
const original = await load();
const map = ResolvedMapSchema.parse(
  JSON.parse(fs.readFileSync("test/fixtures/map.json")),
);
map.scenarios[0].repeatBadges = [];
const empty = original.check(map, map);
empty.constraints = [];
empty.overlaps = [];
empty.routes = [];
empty.labels = { labels: [], lines: [], boxes: [] };
empty.steps = { labels: [], boxes: [], steps: [] };
empty.lines = { boxes: [] };
const cases = [];
function add(name, edit, expected) {
  const input = structuredClone(empty);
  edit(input);
  assert.deepEqual(original.describeDefects(input), expected, name);
  cases.push({ name, input, expected });
}
add("no defects", () => {}, []);
for (const strength of ["required", "preferred"]) {
  for (const holds of [true, false, null]) {
    add(
      `${strength}/${holds}`,
      (r) =>
        r.constraints.push({
          kind: "sameRank",
          nodes: ["a", "b"],
          strength,
          holds,
          message: "rank disagrees",
          origin: "stated",
          path: "layout.hints[0]",
        }),
      strength === "required" && holds === false ? ["rank disagrees"] : [],
    );
  }
}
const contacts = [
  ["labels", "labels", "arrow labels overlap"],
  ["labels", "lines", "a line crosses an arrow label"],
  ["labels", "boxes", "an arrow label covers a box"],
  ["steps", "labels", "a step number covers an arrow label"],
  ["steps", "boxes", "a step number covers a box"],
  ["steps", "steps", "step numbers overlap"],
  ["lines", "boxes", "a line passes over a box"],
];
for (const [group, key, description] of contacts) {
  for (const band of ["defect", "tight"]) {
    add(
      `${group}.${key}/${band}`,
      (r) =>
        r[group][key].push({
          a: "first",
          b: "second",
          gap: band === "defect" ? -0.5 : -0.05,
          band,
        }),
      band === "defect" ? [`${description}: first and second (0.5 em)`] : [],
    );
  }
}
add(
  "overlap dimensions",
  (r) => r.overlaps.push({ pair: ["a", "b"], box: [10, 20, 30, 40] }),
  ["boxes overlap: a and b (30 × 40)"],
);
for (const [defect, message] of [
  [
    { edge: "ab", kind: "detached", gap: 2, end: "to" },
    "arrow ab ends 2 em from its to box",
  ],
  [
    { edge: "ab", kind: "penetrates", depth: 3, node: "a" },
    "arrow ab runs 3 em inside box a",
  ],
  [{ edge: "ab", kind: "empty" }, "arrow ab draws no line"],
  [{ edge: "ab", kind: "disconnected" }, "arrow ab is drawn in pieces"],
])
  add(`route/${defect.kind}`, (r) => r.routes.push(defect), [message]);
// Producer-backed cases connect the consumer examples to actual check() output.
for (const [name, edit, expected] of [
  [
    "drawn tight line contact",
    (m) => {
      delete m.edges.ab.badge;
      m.edges.ab.label = { text: "go", at: [37, 80] };
    },
    [],
  ],
  [
    "drawn defective line contact",
    (m) => {
      delete m.edges.ab.badge;
      m.edges.ab.label = { text: "go", at: [30, 80] };
    },
    ["a line crosses an arrow label: label:ab and line:ab (0.476 em)"],
  ],
  [
    "drawn disconnected route",
    (m) => {
      delete m.edges.ab.badge;
      delete m.edges.ab.label;
      m.edges.ab.path = "M35 40 V60 M35 80 V100";
    },
    ["arrow ab is drawn in pieces"],
  ],
]) {
  const drawn = structuredClone(map);
  edit(drawn);
  const input = original.check(drawn, drawn, {
    measureLabel: () => ({ width: 20, height: 12 }),
  });
  assert.deepEqual(original.describeDefects(input), expected, name);
  cases.push({ name, input, expected });
}
function observe(fn) {
  try {
    return { outcome: "returned", value: fn() };
  } catch (error) {
    return { outcome: "threw", name: error.name, message: error.message };
  }
}
const results = [];
for (const m of data.mutants.filter((m) =>
  ["Survived", "NoCoverage"].includes(m.status),
)) {
  const mutant = await load(m);
  const observations = cases.map((c) => ({
    name: c.name,
    original: observe(() => original.describeDefects(c.input)),
    mutant: observe(() => mutant.describeDefects(c.input)),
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
const output = { originalCases: cases.length, results };
fs.writeFileSync(
  path.join(root, "probes.json"),
  JSON.stringify(output, null, 2) + "\n",
);
console.log(
  JSON.stringify({
    originalCases: cases.length,
    distinguishedMutants: results.length,
    distinctions: results.map((r) => ({ id: r.id, cases: r.distinctions })),
  }),
);
```

## Validation

Build, typecheck and lint passed. `npx vitest related src/layout/stages/report.ts --run`
passed 759 fast tests in 67 files (7.28 seconds). Report-extracted replay reproduced
counts, all ten manual classifications, all 221 source/test hashes and every
probe observation exactly. Earlier five mutation recounts remain unchanged.
Formatting, local evidence links, evidence line limits and diff checks passed.
Full verification is not due in this invocation's iteration 1; the latest
recorded full verification passed in iteration 12. No production/test change, affected sketch scorer,
drawing change, picture or browser test.
