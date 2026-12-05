# Same-rank and lane row mutation baseline

Fresh partial relation-group measurement on 5 December 2026. This report changes
no production code, tests, checker bands, CI thresholds or weekly mutation settings.

## Results

Source revision: 2235469780b8cdb72466c197181fe16cdd025625. Both unit suites ran
through `vitest.all.config.ts`, with per-test coverage, four workers, static
mutants enabled and a 20,000 ms additional timeout allowance. One static mutant
was generated. The initial pass ran 905 tests in 116 seconds. External wall time
was **353.86 seconds** (5 min 53.86 s); Stryker reported 5 min 51 s internally.
Node 24.12.0, Linux, 22 logical CPUs. Validation commands ran after mutation
testing, rather than alongside it. This is observed cost on this machine,
not the separate comparison of cheaper mutation modes.

| Module                                     | Mutants | Killed | Timed out | Survived | No coverage |  Score |
| ------------------------------------------ | ------: | -----: | --------: | -------: | ----------: | -----: |
| `src/layout/relations/stated-structure.ts` |      75 |     56 |         2 |       17 |           0 | 77.33% |

Score is (killed + timed out) / generated. No ignored mutants, compile errors
or runner errors occurred. The two timeouts change the conditional-padding guard
to always true or logical OR; they are Stryker detections, not demonstrated
assertion failures. Fresh relation coverage increases from seven modules to
eight; measured groups remain three of four. Reviewed undetected mutants increase
from 212 to **229** (207 survivors and 22 without coverage). Six earlier parser
runner errors remain inconclusive. All fifteen prior mutation slice recounts
and source/test provenance checks are unchanged.

## Manual review

| Equivalent | Untested branch | Snapshot/exact value | Missing oracle | Unread message | Total |
| ---------: | --------------: | -------------------: | -------------: | -------------: | ----: |
|          0 |               2 |                    0 |             15 |              0 |    17 |

Every replacement was read with its source and execution witnesses. No new
production bug was found. The original passes **392 explicit probe expectations**;
all 17 survivors differ in **1,036 mutant/case observations**. These helper
probes distinguish row contracts; they do not demonstrate a public layout failure.

- **Missing oracle:** IDs 21, 22, 23, 27 and 28 erase or overwrite same-rank
  provenance, role or tier. Required-group arithmetic and preferred-group branch
  assertions leave this metadata unread. ID 23 has 70 execution witnesses,
  including preferred-group controls, but still makes preferred rows contractual.
- **Missing oracle:** IDs 36, 37, 39, 47 and 49 change padding arithmetic or its
  deferred-row guard. Existing required-gap controls allow engine padding to give
  way; the compatible-gap test checks placement status, without proving padding
  was retained. Source geometry checks deliberately exclude engine-derived rows.
- **Missing oracle:** IDs 52, 54, 56 and 57 erase lane kind, conditional role,
  strength or tier. Numeric source-order checks and mutually consistent proof
  production/checking do not independently protect every row tag.
- **Missing oracle:** ID 66 removes the empty-band filter. The book 2-4 witnesses
  execute six occupied lanes, but assert hint verdicts and pin preservation.
  Transitive lane constraints can hide an excess nonadjacent minimum; the row path
  also changes. A direct row oracle distinguishes it. It is not an absent branch.
- **Untested branch:** ID 42 treats margin equality as conditional padding.
  Direct controls use margin 40 versus empty-lane minima 0, 32 and 64, leaving
  equality metadata unprotected. The probe changes provenance/tier at gap equality.
  ID 67 counts exterior empty bands as intervening ones; existing direct controls
  place every empty band between two occupied endpoints. These are both members
  of this class.

The semantic strings above are not diagnostic messages. None of these survivors
is explained by exact assertions replacing a property. Useful geometric oracles
kill most equation changes, while stronger assertions are needed for candidate
padding and row provenance. Follow up with fast-check over strength, deferred
membership, fractional margins, exterior empties and occupied intermediate bands;
assert source versus conditional metadata independently. Use MC/DC for any changed
compound guard. Keep thresholds and test rewrites for the author's final decision.

## Validation

Build, `npm run typecheck`, `npm run lint`, and
`npx vitest related src/layout/relations/stated-structure.ts --run` passed:
747 fast tests across 65 files, 7.14 seconds. Report-extracted scripts exactly
replay counts, classes, 221 source/test hashes, execution witnesses and all probe
observations. Prettier, local evidence links, the 500-line limit and diff checks
passed. No drawings changed. No sketch scorer or browser test applies. Full
verification is not due in iteration 11; iteration 9 passed it.

## Reproduction

Run from the repository root with locked dependencies. Save each script below
at its stated cache path before running it. Raw reports and review records stay
in the ignored cache. These probes are research observations, not unit tests.

```sh
npm run build
mkdir -p .cache/test-strength/relation-structure
python3 - <<'PYBASE'
import hashlib,json,pathlib,subprocess
r=pathlib.Path('.cache/test-strength/relation-structure')
files=[pathlib.Path('src/layout/relations/stated-structure.ts'),*sorted(pathlib.Path('test/unit').rglob('*.test.ts'))]
(r/'baseline.json').write_text(json.dumps({
 'sourceRevision':subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip(),
 'sourceTestHashes':{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}},indent=2)+'\n')
PYBASE
/usr/bin/time -f '%e' -o .cache/test-strength/relation-structure/time.txt \
  npx stryker run .cache/test-strength/relation-structure/stryker.config.json
python3 .cache/test-strength/relation-structure/summarize.py
python3 .cache/test-strength/relation-structure/review.py
python3 .cache/test-strength/relation-structure/summarize.py
node .cache/test-strength/relation-structure/probes.mjs
```

### `.cache/test-strength/relation-structure/stryker.config.json`

```json
{
  "$schema": "./node_modules/@stryker-mutator/core/schema/stryker-schema.json",
  "testRunner": "vitest",
  "mutate": ["src/layout/relations/stated-structure.ts"],
  "reporters": ["clear-text", "json"],
  "thresholds": {
    "high": 80,
    "low": 60,
    "break": 0
  },
  "concurrency": 4,
  "timeoutMS": 20000,
  "vitest": {
    "configFile": "vitest.all.config.ts"
  },
  "coverageAnalysis": "perTest",
  "jsonReporter": {
    "fileName": ".cache/test-strength/relation-structure/mutation.json"
  }
}
```

### `.cache/test-strength/relation-structure/summarize.py`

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

### `.cache/test-strength/relation-structure/review.py`

```python
"""Manual source and execution-witness review; ids belong to this report."""
import json,pathlib
r=pathlib.Path(__file__).parent
reasons={
 '27':('missing oracle','Required same-rank tier becomes empty. Twenty covering tests check geometry or proof arithmetic without independently asserting the contractual tier of group rows.'),
 '21':('missing oracle','Same-rank role becomes empty. Seventy covering tests can retain identical equations, outcomes and mutually consistent certificates; none independently reads this role.'),
 '22':('missing oracle','Same-rank origin becomes empty. Geometric and arithmetic checks do not assert authored provenance of this row; producer and checker can agree on changed metadata.'),
 '23':('missing oracle','Preferred groups receive contractual rather than conditional tiers. Fifty preferred covering tests assert branch status, not the generated row tier.'),
 '28':('missing oracle','Preferred same-rank tier becomes empty. Existing preferred-group branch assertions do not inspect this metadata.'),
 '36':('missing oracle','Padding scale changes multiplication to division. Existing padding controls assert placement status or a required exact gap which can force padding to be deferred; no positive padding-retention oracle reads the candidate gap.'),
 '37':('missing oracle','Padding adds a negative next lead. Existing controls permit padding to give way and check status at the compatible gap, without proving retained engine margin.'),
 '39':('missing oracle','All conditional lane padding is removed. Source-order oracles deliberately exclude engine padding and public compatible-gap controls assert status without retained padding.'),
 '42':('untested branch','Equality of engine margin and structural minimum is absent from existing lane controls (margin 40 versus minima 0/32/64). At equality the replacement changes provenance and tier despite identical numeric gap.'),
 '47':('missing oracle','Every conditional lane row is disabled. Required-gap tests still place or contradict using structural rows; no independent candidate-padding oracle distinguishes this.'),
 '49':('missing oracle','Deferred lane-row membership is inverted. Padding may disappear or reappear while final status/gap controls still pass; no direct oracle protects the candidate deferred-row contract.'),
 '52':('missing oracle','Lane minimum kind becomes empty. Direct source-geometry and proof checks retain the numeric inequality because normalization treats non-equal relations as minima; no independent tag assertion catches it.'),
 '54':('missing oracle','Conditional engine lane role becomes empty. Source-certificate role assertions exercise structural rows, while engine-padding executions do not independently inspect this role.'),
 '56':('missing oracle','Conditional engine lane strength becomes empty. Existing status/geometry checks do not read preferred strength on candidate padding rows.'),
 '57':('missing oracle','Conditional engine lane tier becomes empty. Existing source-proof tier assertions exercise structural rows and padding controls assert status, not candidate conditional tier.'),
 '66':('missing oracle','The book 2-4 integration witnesses include six occupied bands, but assert hint verdicts and pin preservation rather than nonadjacent structural rows. Removing the filter counts occupied bands as empty extent; transitive lane constraints can hide the excess gap and changed proof path.'),
 '67':('untested branch','Tests have all empty bands between the two occupied endpoints. Replacing the intervening slice with all lanes needs exterior empty bands or a different nonlocal pair to distinguish it.'),
}
review=json.loads((r/'review-candidates.json').read_text())
assert {m['id'] for m in review}==reasons.keys()
for m in review:m['classification'],m['reason']=reasons[m['id']]
(r/'survivors.json').write_text(json.dumps(review,indent=2)+'\n')
```

### `.cache/test-strength/relation-structure/probes.mjs`

```js
import fs from "node:fs/promises";
import ts from "typescript";
import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import path from "node:path";
import { pathToFileURL } from "node:url";
const root = ".cache/test-strength/relation-structure";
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
const origin = (axis, path, role, source, strength, tier) => ({
  path,
  axis,
  role,
  origin: source,
  strength,
  tier,
});
for (const direction of ["down", "right"])
  for (const axis of ["x", "y"])
    for (const engine of [false, true])
      for (const strength of ["required", "preferred"])
        for (const count of [0, 1, 2])
          for (const margin of [0, 32, 32 + 1 / 128, 40.1])
            for (const deferredFlag of [false, true]) {
              const lanes = [
                { id: "first", nodes: ["a", "b"], lead: 9, trail: margin / 4 },
                ...Array.from({ length: count }, (_, i) => ({
                  id: `empty${i}`,
                  nodes: [],
                  lead: 999,
                  trail: 999,
                })),
                { id: "last", nodes: ["c"], lead: (3 * margin) / 4, trail: 0 },
              ];
              const input = {
                direction,
                lanes,
                sameRank: [{ nodes: ["a", "b", "d"], path: "group", strength }],
                pins: [],
                boxes: {},
                rankGap: 64,
                crossGap: 32,
              };
              const options = {
                input,
                axis,
                engine,
                deferred: new Set(deferredFlag ? ["lane:first:a:last:c"] : []),
              };
              const expected = [];
              const rank = axis === (direction === "right" ? "x" : "y");
              if (rank) {
                if (engine || strength === "required")
                  for (const [k, to] of ["b", "d"].entries())
                    expected.push([
                      {
                        id: `group#${k}`,
                        from: "a",
                        to,
                        kind: "equal",
                        gap: 0,
                      },
                      origin(
                        axis,
                        "group",
                        "same-rank",
                        "authored",
                        strength,
                        strength === "required" ? "contractual" : "conditional",
                      ),
                    ]);
                for (const from of ["a", "b"]) {
                  const conditional =
                    engine &&
                    margin > count * 32 &&
                    !(deferredFlag && from === "a");
                  const gap = conditional
                    ? Math.ceil(margin * 64) / 64
                    : count * 32;
                  expected.push([
                    {
                      id: `lane:first:${from}:last:c`,
                      from,
                      to: "c",
                      kind: "minimum",
                      gap,
                      size: from,
                    },
                    origin(
                      axis,
                      count ? `lanes.empty${count - 1}` : "lanes.last",
                      "separation",
                      conditional ? "engine" : "structural",
                      conditional ? "preferred" : "required",
                      conditional ? "conditional" : "contractual",
                    ),
                  ]);
                }
              }
              cases.push([
                `${direction}/${axis}/engine=${engine}/${strength}/empty=${count}/margin=${margin}/defer=${deferredFlag}`,
                (m) => {
                  const parts = {
                    system: { relations: [] },
                    relationOrigins: new Map(),
                  };
                  m.addStructure(parts, options);
                  return parts.system.relations.map((r) => [
                    r,
                    parts.relationOrigins.get(r.id),
                  ]);
                },
                expected,
              ]);
            }
// Three occupied bands distinguish intervening occupied bands and exterior empties.
for (const direction of ["down", "right"])
  for (const axis of ["x", "y"])
    for (const engine of [false, true]) {
      const lanes = [
        { id: "before", nodes: [], lead: 999, trail: 999 },
        { id: "first", nodes: ["a"], lead: 0, trail: 10 },
        { id: "middle", nodes: ["b"], lead: 20, trail: 50 },
        { id: "inner", nodes: [], lead: 999, trail: 999 },
        { id: "last", nodes: ["c"], lead: 30, trail: 0 },
        { id: "after", nodes: [], lead: 999, trail: 999 },
      ];
      const options = {
        axis,
        engine,
        deferred: new Set(),
        input: { direction, lanes, sameRank: [] },
      };
      const expected =
        axis !== (direction === "right" ? "x" : "y")
          ? []
          : [
              ["first", "a", "middle", "b", 0, 30, "middle"],
              ["first", "a", "last", "c", 32, 40, "inner"],
              ["middle", "b", "last", "c", 32, 80, "inner"],
            ].map(([left, from, right, to, minimum, padding, band]) => [
              {
                id: `lane:${left}:${from}:${right}:${to}`,
                from,
                to,
                kind: "minimum",
                gap: engine ? padding : minimum,
                size: from,
              },
              origin(
                axis,
                `lanes.${band}`,
                "separation",
                engine ? "engine" : "structural",
                engine ? "preferred" : "required",
                engine ? "conditional" : "contractual",
              ),
            ]);
      cases.push([
        `three occupied/exterior empty ${direction}/${axis}/engine=${engine}`,
        (m) => {
          const parts = {
            system: { relations: [] },
            relationOrigins: new Map(),
          };
          m.addStructure(parts, options);
          return parts.system.relations.map((r) => [
            r,
            parts.relationOrigins.get(r.id),
          ]);
        },
        expected,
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
      return isDeepStrictEqual(actual, c[2])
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
