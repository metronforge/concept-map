# Hint-checker mutation baseline

Fresh checker slice on 5 December 2026, after the overlap-gap fix in #218.
This report measures the independent hint verdicts, without changing production
code, tests, thresholds or weekly mutation settings.

## Run and results

Measured revision: `81a121f6f0324a68a1ae62a7f85124f2abbb027f`.
Stryker used both suites (`vitest.all.config.ts`), per-test coverage, four workers
and a 20,000 ms timeout allowance. Seven static mutants were included. The
initial pass ran 978 tests in 139 seconds. External wall time was **511.67
seconds (8 min 31.67 s)**; Stryker reported 8 min 29 s internally.
Node was 24.12.0 on Linux, with 22 logical CPUs available. Related tests and
full verification overlapped the mutation run; this is an observed cost,
not an isolated timing comparison with another mutation mode.

| Module                       | Mutants | Killed | Timed out | Survived | No coverage |  Score |
| ---------------------------- | ------: | -----: | --------: | -------: | ----------: | -----: |
| `src/layout/stages/hints.ts` |     162 |    143 |         0 |       18 |           1 | 88.27% |

Score is `(killed + timed out) / all mutants`. No mutants were ignored or had
compile errors. This increases fresh checker coverage from seven modules to
eight and reviewed undetected mutants from 105 to **124** (114 survivors and
ten uncovered across fresh reports). Complete mutation groups remain two of
four; the remaining checker and relation modules are still pending. The old run had the same counts; this reruns current source with both suites.

## Manual classes and examples

All nineteen undetected mutants were reviewed against their source replacement,
execution witnesses, existing assertions and distinguishing probes. Classification
uses the reason the tests missed a change, rather than its mutator name.

| Module       | Equivalent | Untested branch/input partition | Snapshot/exact value | Missing oracle | Unread message | Total |
| ------------ | ---------: | ------------------------------: | -------------------: | -------------: | -------------: | ----: |
| Hint checker |          0 |                              17 |                    0 |              0 |              2 |    19 |

Representative input partitions:

- Mutant 54, line 32, changes the side normal-distance comparison from `<=` to
  `<`. A left-side endpoint at exactly `50 * 8 * Number.EPSILON` from a zero
  boundary is accepted by the original and refused by the mutant. Existing
  side tests do not distinguish this equality.
- Mutant 80, line 50, makes the required-pin distance comparison strict. With
  a box centred at the origin and a pin at `[1e-6, 0]`, the original holds and
  the mutant fails. The existing pin examples use zero or larger distances.
- Mutant 154, line 100, removes `position !== undefined` from the same-rank
  predicate. If both named resolved nodes are missing, comparing their two
  undefined positions wrongly reports a shared rank. Removing optional access
  instead (mutant 149) throws on a missing node. Neither partition is tested.

Other input gaps concern missing side geometry, the magnitude and lower/upper
limits of machine-roundoff allowances, and an endpoint beyond the upper tangent
extent of a box. In particular, side rejection examples include `M60 5 H100`
for box `[10, 10, 50, 30]`, below its y extent; the corresponding above-extent
case `M60 45 H100` is absent. Mutant 61 removes that upper check and accepts it.
The sole uncovered mutant, 11 at line 17, changes the missing-box/path defensive
return from false to true. Its empty execution-witness list corroborates the
missing input partition; it is not equivalent.

The two unread-message examples are mutants 160 and 161 at line 105. They blank
`honoured` and `not honoured` respectively, leaving the hint name and verdict
intact. Side and same-rank assertions check hint identity or `holds`, but do not
read these suffixes. By contrast, the free-hint test explicitly checks its
explanatory message. Classifying all string replacements as harmless would
miss this distinction. No equivalent, snapshot-class or missing-oracle example
was found in this slice; those classes have zero counts, not inferred examples.

## Probe method and limits

The replay transpiles the original module or one report replacement in memory,
resolving its unchanged imports to `dist/`. It never edits a production file.
All **81 original expectations** pass. Each of the nineteen undetected mutants
is distinguished, with **145 differing mutant/case observations** among 1,539
comparisons. Every original full verdict is rechecked before comparison.

These are direct helper inputs, using the fields the helper reads. Missing
geometry cases probe its defensive behavior; they do not claim an incomplete
resolved map passes structural schema validation. Boolean expectations come
from box boundaries, distances and sketch ranks. Comparing whole verdicts also
exposes the two missing message suffixes. This is survivor classification,
not an exhaustive geometric oracle, public-entry validation test or MC/DC audit.

An initial research harness retained a mutable node fixture across cases,
which could change a saved earlier case. The final harness clones each case
and rechecks its original verdict. The all-nodes-missing case was also added
explicitly to distinguish mutant 154. These corrections changed only ignored
research scripts; no production bug was found.

The results support boundary and missing-geometry cases in a later test task.
They do not justify replacing the existing rank/order assertions or adding a
score threshold here. Checker/relation mutations, cheaper-mode comparisons,
controlled interactions and the final recommendation remain separate work.

## Reproduction and raw files

From the repository root with locked dependencies installed:

```sh
npm run build
mkdir -p .cache/test-strength/checker-hints
python3 - <<'PYBASE'
import hashlib, json, pathlib, subprocess
root = pathlib.Path('.cache/test-strength/checker-hints')
files = [pathlib.Path('src/layout/stages/hints.ts')]
files += sorted(pathlib.Path('test/unit').rglob('*.test.ts'))
baseline = {'sourceRevision': subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip(),
            'sourceTestHashes': {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}}
(root / 'baseline.json').write_text(json.dumps(baseline, indent=2) + '\n')
PYBASE
/usr/bin/time -p -o .cache/test-strength/checker-hints/time.txt \
  npx stryker run --mutate 'src/layout/stages/hints.ts' \
  --reporters clear-text,json --coverageAnalysis perTest \
  --concurrency 4 --timeoutMS 20000 \
  > .cache/test-strength/checker-hints/run.log 2>&1
cp reports/mutation/mutation.json .cache/test-strength/checker-hints/mutation.json
python3 .cache/test-strength/checker-hints/summarize.py
node .cache/test-strength/checker-hints/probes.mjs
```

The actual run used an ignored configuration copy with those same options and
`jsonReporter.fileName` directed to the cache. Both commands use the unchanged
weekly configuration's `vitest.all.config.ts`; neither excludes static mutants.

Raw report, timing, environment, configuration, 221 source/test hashes,
per-survivor manual list (file, line, mutator, class and reason), execution
witnesses, probes, counts and validation logs stay in that cache folder.
`before-counts.json` and `after-counts.json` retain prior-slice recounts;
`before-measure.json` and `after-measure.json` retain research coverage counts.
Save the scripts below at the paths in the command. The summary script checks
exact source equality and all source/test hashes. It does not classify mutants:
when the manual `survivors.json` is present, it validates the review and counts
its classes; otherwise it prints candidates for manual review. A fresh run may
produce different candidates and must be reviewed again.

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
const report = JSON.parse(fs.readFileSync(path.join(root, "mutation.json")));
const file = "src/layout/stages/hints.ts";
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
  const base = pathToFileURL(path.resolve("dist/layout/stages/hints.js"));
  js = js.replace(
    /from (["'])(\.[^"']+)\1/g,
    (_, q, relative) => `from ${q}${new URL(relative, base).href}${q}`,
  );
  return import(
    "data:text/javascript;base64," + Buffer.from(js).toString("base64")
  );
}

const original = await load();
const cases = [];
function add(name, hints, expected, options = {}) {
  const source = {
    direction: options.direction ?? "down",
    nodes: {},
    edges: { ab: { from: "a", to: "b" } },
    layout: { hints },
  };
  const resolved = {
    nodes: options.nodes ?? {
      a: { box: [10, 10, 50, 30] },
      b: { box: [150, 10, 50, 30] },
    },
    edges: options.edges ?? { ab: { path: "M60 25 H150" } },
  };
  if (options.noSourceEdge) source.edges = {};
  const value = original.checkHints(source, resolved);
  assert.deepEqual(
    value.map((v) => v.holds),
    expected,
    name,
  );
  cases.push(structuredClone({ name, source, resolved, expected: value }));
}
const side = {
  kind: "side",
  edge: "ab",
  end: "from",
  side: "right",
  strength: "required",
};
for (const [s, from, to] of [
  ["top", "M35 10 V0", "M175 0 V10"],
  ["right", "M60 25 H100", "M220 25 H200"],
  ["bottom", "M35 40 V60", "M175 60 V40"],
  ["left", "M10 25 H0", "M100 25 H150"],
])
  for (const end of ["from", "to"])
    add(`${s} ${end}`, [{ ...side, side: s, end }], [true], {
      edges: { ab: { path: end === "from" ? from : to } },
    });
add("missing source edge", [side], [false], { noSourceEdge: true });
add("missing endpoint box", [side], [false], {
  nodes: { b: { box: [150, 10, 50, 30] } },
});
add("missing resolved edge", [side], [false], { edges: {} });
add("missing path", [side], [false], { edges: { ab: {} } });
for (const p of [
  "M60 25",
  "M60 25 H100 M110 25 H150",
  "M59 25 H100",
  "M60 5 H100",
  "M60 45 H100",
])
  add(`outside or discontinuous ${p}`, [side], [false], {
    edges: { ab: { path: p } },
  });
// Positive dimensions dominate tiny boundary values, making epsilon exact.
const e = Number.EPSILON * 8;
for (const [s, point, delta] of [
  ["left", [0, 15], [50 * e, 0]],
  ["top", [25, 0], [0, 30 * e]],
]) {
  for (const sign of [-1, 1])
    for (const scale of [0, 0.5, 1, 2]) {
      const p = point.map((v, i) => v + sign * scale * delta[i]);
      add(
        `${s} normal roundoff ${sign} ${scale}`,
        [{ ...side, side: s }],
        [scale <= 1],
        {
          nodes: { a: { box: [0, 0, 50, 30] } },
          edges: { ab: { path: `M${p[0]} ${p[1]} L100 100` } },
        },
      );
    }
}
for (const [s, point, delta] of [
  ["left", [0, 0], [0, -30 * e]],
  ["top", [0, 0], [-50 * e, 0]],
  ["left", [0, 30], [0, 30 * e]],
  ["top", [50, 0], [50 * e, 0]],
])
  for (const scale of [0, 0.5, 1, 2]) {
    const p = point.map((v, i) => v + scale * delta[i]);
    add(
      `${s} tangent roundoff ${point} ${scale}`,
      [{ ...side, side: s }],
      [scale <= 1],
      {
        nodes: { a: { box: [0, 0, 50, 30] } },
        edges: { ab: { path: `M${p[0]} ${p[1]} L100 100` } },
      },
    );
  }
const pin = { kind: "pin", node: "a", at: [35, 25], strength: "required" };
add("required centred", [pin], [true]);
add("required displaced", [{ ...pin, at: [36, 25] }], [false]);
add("required missing node", [pin], [false], { nodes: {} });
for (const distance of [0.5e-6, 1e-6, 2e-6])
  add(
    `required boundary ${distance}`,
    [{ ...pin, at: [distance, 0] }],
    [distance <= 1e-6],
    { nodes: { a: { box: [-25, -15, 50, 30] } } },
  );
add("preferred centred", [{ ...pin, strength: "preferred" }], [null]);
add("preferred missing node", [{ ...pin, strength: "preferred" }], [false], {
  nodes: {},
});
for (const direction of ["down", "right"]) {
  const rank = direction === "right" ? 0 : 1,
    cross = 1 - rank;
  for (const [name, change, expected] of [
    ["shared rank", () => {}, [null, null]],
    [
      "broken rank",
      (h, n) => {
        n.b.box[rank] += 100;
      },
      [false, false],
    ],
    [
      "reversed order",
      (h, n) => {
        n.a.box[cross] = 200;
      },
      [false, false],
    ],
    [
      "collapsed order",
      (h, n) => {
        n.a.box[cross] = n.b.box[cross];
      },
      [false, false],
    ],
    [
      "no requested order",
      (h) => {
        h[1].at[cross] = h[0].at[cross];
      },
      [null, null],
    ],
    [
      "same rounded rank",
      (h, n) => {
        h[1].at[rank] += 1 / 256;
        n.b.box[rank] += 100;
      },
      [false, false],
    ],
    [
      "different rounded rank",
      (h, n) => {
        h[1].at[rank] += 1 / 64;
        n.b.box[rank] += 100;
      },
      [null, null],
    ],
    [
      "mixed strength",
      (h, n) => {
        h[1].strength = "required";
        n.b.box[rank] += 100;
      },
      [null, false],
    ],
  ]) {
    const h = [
      { ...pin, strength: "preferred", at: [35, 25] },
      { ...pin, node: "b", strength: "preferred", at: [175, 25] },
    ];
    const n = { a: { box: [10, 10, 50, 30] }, b: { box: [150, 10, 50, 30] } };
    if (direction === "right") {
      for (const p of h) p.at.reverse();
      for (const v of Object.values(n))
        v.box = [v.box[1], v.box[0], v.box[3], v.box[2]];
    }
    change(h, n);
    add(`${direction} ${name}`, h, expected, { direction, nodes: n });
  }
  const h = { kind: "sameRank", nodes: ["a", "b"], strength: "required" };
  const n = { a: { box: [10, 10, 50, 30] }, b: { box: [150, 10, 50, 30] } };
  if (direction === "right") n.b.box[0] = 10;
  add(`${direction} sameRank aligned`, [h], [true], { direction, nodes: n });
  const broken = structuredClone(n);
  broken.b.box[rank] += 1;
  add(`${direction} sameRank broken`, [h], [false], {
    direction,
    nodes: broken,
  });
  delete n.b;
  add(`${direction} sameRank missing`, [h], [false], { direction, nodes: n });
}
add(
  "sameRank all nodes missing",
  [{ kind: "sameRank", nodes: ["a", "b"], strength: "required" }],
  [false],
  { nodes: {} },
);
add("free", [{ kind: "free", edge: "ab", strength: "required" }], [null]);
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
  for (const c of cases)
    assert.deepEqual(
      original.checkHints(c.source, c.resolved),
      c.expected,
      c.name,
    );
  const observations = cases.map((c) => ({
    name: c.name,
    original: observe(() => original.checkHints(c.source, c.resolved)),
    mutant: observe(() => mutant.checkHints(c.source, c.resolved)),
  }));
  const distinctions = observations
    .filter((o) => JSON.stringify(o.original) !== JSON.stringify(o.mutant))
    .map((o) => o.name);
  assert.ok(distinctions.length, m.id);
  results.push({ id: m.id, observations, distinctions });
}
fs.writeFileSync(
  path.join(root, "probes.json"),
  JSON.stringify({ originalCases: cases.length, cases, results }, null, 2) +
    "\n",
);
console.log(
  JSON.stringify({
    originalCases: cases.length,
    distinctions: results.map((r) => ({ id: r.id, cases: r.distinctions })),
  }),
);
```

## Validation

`npm run build` and the typecheck/lint stages of full verification passed.
`npx vitest related src/layout/stages/hints.ts --run` passed 794 fast tests in
75 files (7.20 seconds). All 81 original probe expectations and all nineteen
survivor distinctions pass. Report-extracted replay reproduces all counts,
classes, execution witnesses and probes exactly. Full `npm run verify` passed
with 1,733 fast tests in 13.9 seconds and an explicit 60-second budget. Formatting,
evidence links, line limits and diff checks pass. No source/test/threshold changes,
affected sketch scorers, drawing changes, pictures or browser tests.
