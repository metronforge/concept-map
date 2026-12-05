# Stated-relation checker mutation baseline

Fresh independent checker slice on 5 December 2026, after the overlap-gap fix
in #218. Production code, tests, thresholds and weekly settings are unchanged.

## Run and results

Measured revision: `05c5fef6a28f6fdd31f7f926b5772ce0b87eb589`.
Stryker used both suites (`vitest.all.config.ts`), per-test coverage, four workers,
a 20,000 ms timeout allowance and four static mutants. The initial pass ran
987 tests in 154 seconds. External wall time was **461.17 seconds (7 min 41.17 s)**;
Stryker reported 7 min 39 s internally. Node was 24.12.0 on Linux, with 22 logical
CPUs available. Build, typecheck, lint and related tests overlapped the run;
this is observed cost, not an isolated comparison with a cheaper mode.

| Module                                | Mutants | Killed | Timed out | Survived | No coverage |  Score |
| ------------------------------------- | ------: | -----: | --------: | -------: | ----------: | -----: |
| `src/layout/stages/relation-check.ts` |     157 |    128 |         0 |       25 |           4 | 81.53% |

Score is `(killed + timed out) / all mutants`; none were ignored or had compile
errors. Fresh checker modules rise from eight to nine; reviewed undetected
mutants rise from 124 to **153** (139 survivors, fourteen uncovered across fresh
reports). Complete groups remain two of four: path grammar and relation-stage
mutations remain pending. Historical counts were 124 killed, 29 survived and
four uncovered; they are not used as the fresh baseline.

## Manual classes and examples

All 29 undetected mutants were reviewed against replacements, execution
witnesses, existing assertions and probes. Classes describe why tests missed
a change, rather than its mutator kind.

| Module           | Equivalent | Untested branch/input partition | Snapshot/exact value | Missing oracle | Unread message | Total |
| ---------------- | ---------: | ------------------------------: | -------------------: | -------------: | -------------: | ----: |
| Relation checker |          3 |                              17 |                    0 |              0 |              9 |    29 |

- Equivalent 12 replaces multiplication by `Math.max(1, abs(limit))` with
  division. Every call supplies the positive constant `1/128`, so that factor
  is exactly one. Equivalents 85 and 87 replace the internal `centre` argument
  with an empty string: both select the same size/2 fallback in `anchor()`.
  These are source-level equivalence arguments, supported by 846 comparisons.
- Input mutants 9, 13 and 14 expose roundoff-strip coverage: the existing
  half-grid equality does not distinguish the allowance above it. Mutants 28
  and 30 substitute centres for starts; unequal extents on the checked axis
  distinguish them. Mutants 21 and 49 lower omitted vertical rank gaps.
- Input mutants 89 and 103 change `every` to `some`. Two-axis between cases
  with one violated axis, and four-node spacing with gaps 32, 33, 34, expose
  these changes. Three-node symmetric spacing alone cannot supply a mixture
  of on-mean and off-mean gaps. Mutant 98 inflates gaps by twice the prior
  extent; a legal equal-gap row with unequal extents distinguishes it.
- Unread-message mutants include 70 (`exactly`), 78 (alignment spread) and
  93 (the two-axis deviation separator). The direct message assertion reads
  a non-exact gap explanation, leaving the exact branch unprotected. Others
  blank spacing details or the honoured/not-honoured suffixes.

Four uncovered mutants (136–139) alter the missing-box verdict or its text.
They are classified as untested input partitions because that entire branch
has no execution witness. Three surviving filter/guard changes (131, 133, 135)
also require missing geometry. This differs from the nine executed but unread
message mutants. No snapshot-class or missing-oracle case was found here.

## Probe method and limits

The replay transpiles one replacement at a time in memory and resolves unchanged
imports to `dist/`. All **282 calculated original expectations** pass. Every
non-equivalent mutant differs: **921 differing observations** among 8,178
comparisons, including 846 matches for the three equivalents. Original full
verdicts are rechecked after each mutant. No production bug was found.

Cases cover directions, sides, explicit/default gaps, exact/minimum relations,
anchors with unequal extents, fractions, axis combinations, tolerance boundaries,
spacing and absent boxes. They use only helper-consumed fields; absent-box cases
do not claim incomplete maps pass the public schema. Full-verdict comparisons
expose messages; `holds` expectations come from calculated box arrangements.
An initial spacing probe rounded away its intended roundoff boundary when
constructing coordinates; two such cases were removed. The final cases all
check their original verdict before classifying mutants. This is classification,
not an exhaustive oracle or a new MC/DC audit. Test rewrites remain deferred.

## Reproduction and raw files

From the repository root with locked dependencies installed, save the two scripts
below as `summarize.py` and `probes.mjs` in the cache folder, then run:

```sh
npm run build
mkdir -p .cache/test-strength/checker-relations
python3 - <<'PYBASE'
import hashlib, json, pathlib, subprocess
root = pathlib.Path('.cache/test-strength/checker-relations')
files = [pathlib.Path('src/layout/stages/relation-check.ts')]
files += sorted(pathlib.Path('test/unit').rglob('*.test.ts'))
baseline = {'sourceRevision': subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip(),
            'sourceTestHashes': {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}}
(root / 'baseline.json').write_text(json.dumps(baseline, indent=2) + '\n')
PYBASE
/usr/bin/time -p -o .cache/test-strength/checker-relations/time.txt \
  npx stryker run --mutate 'src/layout/stages/relation-check.ts' \
  --reporters clear-text,json --coverageAnalysis perTest \
  --concurrency 4 --timeoutMS 20000 \
  > .cache/test-strength/checker-relations/run.log 2>&1
cp reports/mutation/mutation.json .cache/test-strength/checker-relations/mutation.json
python3 .cache/test-strength/checker-relations/summarize.py
node .cache/test-strength/checker-relations/probes.mjs
```

The measured run used an ignored configuration copy with the same options and
`jsonReporter.fileName` set to the cache path. Both use the unchanged weekly
configuration's `vitest.all.config.ts`, including static mutants. Raw JSON,
configuration, environment, timing, 221 hashes, manual per-survivor reasons,
execution witnesses and probe outputs stay in `.cache/test-strength/checker-relations/`.
Before/after files retain counts and earlier slice recounts. The summary script
checks source equality and hashes; it counts an existing manual review or emits
candidates for review. It does not classify automatically. Fresh candidates
require manual review; the replay's three equivalent ids apply to this run.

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

```javascript
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import assert from "node:assert/strict";
const root = path.dirname(new URL(import.meta.url).pathname);
const report = JSON.parse(
  fs.readFileSync(
    path.join(root, process.env.RELATION_REPORT ?? "mutation.json"),
  ),
);
const file = "src/layout/stages/relation-check.ts",
  data = report.files[file];
async function load(mutant) {
  let source = data.source;
  if (mutant) {
    const offset = (p) =>
      source
        .split("\n")
        .slice(0, p.line - 1)
        .reduce((n, l) => n + l.length + 1, 0) +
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
  const base = pathToFileURL(
    path.resolve("dist/layout/stages/relation-check.js"),
  );
  js = js.replace(
    /from (["'])(\.[^"']+)\1/g,
    (_, q, r) => `from ${q}${new URL(r, base).href}${q}`,
  );
  return import(
    "data:text/javascript;base64," + Buffer.from(js).toString("base64")
  );
}
const original = await load(),
  cases = [];
function add(name, hint, boxes, holds, direction = "down") {
  const h = {
    strength: "required",
    origin: "stated",
    path: "layout.hints[0]",
    ...hint,
  };
  const source = { direction },
    resolved = {
      nodes: Object.fromEntries(
        Object.entries(boxes).map(([id, box]) => [id, { box }]),
      ),
    };
  const expected = original.statedRelationVerdict(h, source, resolved);
  assert.equal(expected.holds, holds, name);
  cases.push(structuredClone({ name, hint: h, source, resolved, expected }));
}
const tolerance = 1 / 128,
  allowance = Number.EPSILON * 64;
const relation = {
  kind: "relation",
  node: "b",
  of: "a",
  side: "right",
  gap: 32,
};
for (const direction of ["down", "right"])
  for (const side of ["right", "left", "above", "below"])
    for (const exact of [false, true])
      for (const explicit of [false, true]) {
        const axis = ["left", "right"].includes(side) ? 0 : 1;
        const rank = direction === "right" ? 0 : 1,
          gap = explicit ? 32 : axis === rank ? 64 : 32;
        for (const [label, delta, ok] of [
          ["below", -1, false],
          ["exact", 0, true],
          ["above", 1, !exact],
        ]) {
          const a = [0, 0, 20, 30],
            b = [0, 0, 40, 50];
          b[axis] = ["right", "below"].includes(side)
            ? a[axis + 2] + gap + delta
            : -(b[axis + 2] + gap + delta);
          add(
            `${direction} ${side} ${exact} ${explicit} ${label}`,
            { ...relation, side, exact, gap: explicit ? gap : undefined },
            { a, b },
            ok,
            direction,
          );
        }
      }
for (const exact of [false, true])
  for (const sign of [-1, 1])
    for (const delta of [
      tolerance,
      tolerance + allowance,
      tolerance + 2 * allowance,
    ]) {
      const gap = 32 + sign * delta;
      add(
        `relation tolerance ${exact} ${sign} ${delta}`,
        { ...relation, exact },
        { a: [0, 0, 20, 30], b: [20 + gap, 0, 40, 50] },
        (!exact && sign === 1) || delta <= tolerance + allowance,
      );
    }
for (const axis of ["x", "y"])
  for (const anchor of ["start", "centre", "end"])
    for (const delta of [
      0,
      tolerance,
      tolerance + allowance,
      tolerance + 2 * allowance,
      1,
    ]) {
      const i = axis === "x" ? 0 : 1,
        a = [0, 0, 20, 30],
        b = [0, 0, 40, 50];
      b[i] =
        anchor === "start"
          ? delta
          : anchor === "end"
            ? a[i + 2] - b[i + 2] + delta
            : (a[i + 2] - b[i + 2]) / 2 + delta;
      add(
        `align ${axis} ${anchor} ${delta}`,
        { kind: "align", nodes: ["a", "b"], same: axis, anchor },
        { a, b },
        delta <= tolerance + allowance,
      );
    }
for (const axes of [["x"], ["y"], ["x", "y"]])
  for (const at of [
    [1, 2],
    [1, 4],
    [3, 4],
  ])
    for (const sign of [-1, 1])
      for (const delta of [
        0,
        tolerance,
        tolerance + allowance,
        tolerance + 2 * allowance,
        1,
      ]) {
        const a = [-10, -10, 20, 20],
          c = [54, 118, 20, 20];
        const b = [
          (64 * at[0]) / at[1] - 10,
          (128 * at[0]) / at[1] - 10,
          20,
          20,
        ];
        b[axes[0] === "x" ? 0 : 1] += sign * delta;
        add(
          `between ${axes} ${at} ${sign} ${delta}`,
          { kind: "between", node: "b", of: ["a", "c"], at, axes },
          { a, b, c },
          delta <= tolerance + allowance,
        );
      }
for (const direction of ["down", "right"])
  for (const axis of ["x", "y"]) {
    const i = axis === "x" ? 0 : 1,
      minimum = (direction === "right" ? 0 : 1) === i ? 64 : 32;
    for (const [label, gaps, ok] of [
      ["minimum", [minimum, minimum], true],
      ["larger", [minimum + 10, minimum + 10], true],
      ["too small", [minimum - 1, minimum - 1], false],
      ["uneven", [minimum, minimum + 1], false],
      ["tolerance", [minimum, minimum + 2 * tolerance], true],
      ["beyond", [minimum, minimum + 2 * (tolerance + 2 * allowance)], false],
      ["minimum tolerance", [minimum - tolerance, minimum - tolerance], true],
      [
        "minimum beyond",
        [
          minimum - tolerance - 2 * allowance,
          minimum - tolerance - 2 * allowance,
        ],
        false,
      ],
      ["four unequal", [minimum, minimum, minimum + 3], false],
      ["four partial", [minimum, minimum + 1, minimum + 2], false],
    ]) {
      let p = 0;
      const boxes = {};
      const ids = ["a", "b", "c", "d"].slice(0, gaps.length + 1);
      for (const [j, id] of ids.entries()) {
        const b = [0, 0, 20 + j * 10, 30 + j * 10];
        b[i] = p;
        boxes[id] = b;
        p += b[i + 2] + (gaps[j] ?? 0);
      }
      add(
        `spacing ${direction} ${axis} ${label}`,
        { kind: "equalSpacing", nodes: ids, axis },
        boxes,
        ok,
        direction,
      );
    }
  }
for (const hint of [
  relation,
  { kind: "align", nodes: ["a", "b"], same: "x", anchor: "start" },
  { kind: "between", node: "b", of: ["a", "c"], axes: ["x", "y"], at: [1, 2] },
  { kind: "equalSpacing", nodes: ["a", "b", "c"], axis: "x" },
]) {
  for (const missing of ["a", "b", "c", "all"]) {
    const boxes = {
      a: [0, 0, 20, 20],
      b: [52, 0, 20, 20],
      c: [104, 0, 20, 20],
    };
    if (missing === "all") Object.keys(boxes).forEach((k) => delete boxes[k]);
    else delete boxes[missing];
    if (missing === "c" && ["relation", "align"].includes(hint.kind)) continue;
    add(`missing ${hint.kind} ${missing}`, hint, boxes, false);
  }
}
function observe(fn) {
  try {
    return { outcome: "returned", value: fn() };
  } catch (e) {
    return { outcome: "threw", name: e.name, message: e.message };
  }
}
const results = [];
for (const m of data.mutants.filter((m) =>
  ["Survived", "NoCoverage"].includes(m.status),
)) {
  const mutant = await load(m);
  const observations = cases.map((c) => ({
    name: c.name,
    original: observe(() =>
      original.statedRelationVerdict(c.hint, c.source, c.resolved),
    ),
    mutant: observe(() =>
      mutant.statedRelationVerdict(c.hint, c.source, c.resolved),
    ),
  }));
  for (const c of cases)
    assert.deepEqual(
      original.statedRelationVerdict(c.hint, c.source, c.resolved),
      c.expected,
      c.name,
    );
  const distinctions = observations
    .filter((o) => JSON.stringify(o.original) !== JSON.stringify(o.mutant))
    .map((o) => o.name);
  assert.equal(
    distinctions.length === 0,
    ["12", "85", "87"].includes(m.id),
    m.id,
  );
  results.push({ id: m.id, observations, distinctions });
}
fs.writeFileSync(
  path.join(root, "probes.json"),
  JSON.stringify({ originalCases: cases.length, cases, results }, null, 2) +
    "\n",
);
console.log(
  JSON.stringify(
    {
      originalCases: cases.length,
      distinctions: results.map((r) => ({
        id: r.id,
        count: r.distinctions.length,
        example: r.distinctions.slice(0, 3),
      })),
    },
    null,
    2,
  ),
);
```

## Validation

Build, typecheck and lint passed. `npx vitest related
src/layout/stages/relation-check.ts --run` passed 799 fast tests in 77 files
(9.80 seconds). Report-extracted replay reproduces counts, classes, all 221
hashes, execution witnesses and every probe observation exactly. Formatting,
evidence links, line limits and diff checks pass. Full verify is not due in
iteration 4; the preceding iteration passed it. No source/test/threshold changes,
affected sketch scorer, drawing changes, pictures or browser tests.
