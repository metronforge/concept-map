# Arrow-route checker mutation baseline

Fresh partial checker rerun on 5 December 2026, after the overlap-gap fix in
#218 merged. This adds `edge-routes.ts` to the six freshly measured checker
modules. Production code, tests, thresholds and weekly mutation settings are
unchanged.

## Run and results

Measured revision: `da1c78cd`; the complete hash and 221 source/test hashes
are in `baseline.json`. Both suites ran through `vitest.all.config.ts`,
with per-test coverage, four workers and a 20,000 ms timeout allowance.
Static mutants were enabled: **four** were generated and included.
The initial run passed 976 selected tests in 142 seconds.
External wall time was **545.02 seconds (9 min 5.02 s)**; Stryker reported
9 min 3 s internally. Node was 24.12.0 with 22 logical CPUs available.
Build finished first; typecheck, lint and related tests overlapped the mutation
run, so this is observed cost rather than an isolated benchmark.

| Module                             | Mutants | Killed | Timed out | Survived | No coverage |  Score |
| ---------------------------------- | ------: | -----: | --------: | -------: | ----------: | -----: |
| `src/layout/stages/edge-routes.ts` |     116 |    107 |         0 |        9 |           0 | 92.24% |

Score is `(killed + timed out) / mutants`. No mutants were ignored or had
compile errors. Fresh checker coverage increases from six modules to seven;
complete mutation groups remain two of four. Across all fresh reports,
**105 undetected mutants** are manually reviewed (96 survivors and nine
without coverage). Earlier six slice recounts are unchanged. The route checker
was absent from the historical pre-validation baseline.

## Manual classification

Each survivor was inspected against the source replacement, related assertions
and distinguishing probes. Classification is by the missing check, not by
mutator name. The raw list holds file, line, mutator, status, replacement,
class and reason for every survivor.

| Module       | Equivalent | Untested branch | Snapshot/exact value | Missing oracle | Unread message | Total |
| ------------ | ---------: | --------------: | -------------------: | -------------: | -------------: | ----: |
| Arrow routes |          2 |               4 |                    0 |              3 |              0 |     9 |

Representative findings (ids are local to this raw run):

- **Equivalent:** id 37 adds an outer loop iteration with `i=4`. Its inner
  loop starts at five and requires `j<4`, so it does no work. Id 47 adds
  divisions when the slope is zero. Their infinity or NaN candidates fail
  the existing closed-interval filter and never reach the depth calculation.
  These arguments apply to the finite geometry the public checker admits.
- **Untested input partitions:** ids 89, 102 and 114 change strict comparisons
  to inclusive comparisons at subpath separation, endpoint attachment and
  penetration tolerances. Existing tests do not hit those exact equalities.
  Id 93 reads the previous subpath's second vertex instead of its last;
  connected/disconnected fixtures use two-point subpaths.
- **Missing oracle:** id 51 changes a candidate-position numerator from a
  difference to a sum; id 62 drops the end parameter `t=1`; id 119 multiplies
  penetration depth by text size instead of dividing. Existing penetration
  cases check kind and node, but omit the numeric depth. Even the test named
  “penetration depth is exact at a corner cut, in em” checks only kind/node.
  The strict-layout message regex accepts any numeric depth.

There are no snapshot or unread-message cases in this slice. Exact numeric
examples are useful independent oracles here; replacing them is not indicated.

## Independent probes and implications

All **18 original expectations pass**. Seven non-equivalent survivors differ
in **12 mutant/case observations**. Both equivalent survivors match all 18
cases (36 comparisons), supporting the source arguments above.

The probe for id 51 uses a segment from `[-2,-2]` to `[2,8]` against box
`[0,0,10,8]`. Its left and bottom insets meet at parameter `6/7`; the
maximum depth is `10/7` drawing units, or `5/7` em at text size two.
The original rounds to **0.714 em**, while the mutant returns **0.333 em**.
A separate route ending at a target centre distinguishes id 62. The probes
also cover missing boxes, self-loop deduplication, three-vertex subpaths,
and all three exact tolerance boundaries.

These are direct route-function research probes, not additional unit tests
or corpus defect counts. No production bug was found. The result corroborates
the [route MC/DC audit](mcdc-routes.md): complete Boolean pairs do not prove
the segment-depth maximum or its units. Follow-up properties should compare
depth against an independent geometric oracle and check scale invariance,
with exact boundary examples and MC/DC for compound guards. Remaining
checker/relation runs, cheaper modes and controlled hint interactions still
precede the final recommendation.

## Reproduction and raw files

Run from the repository root with locked dependencies installed. Save the two
complete scripts below as `summarize.py` and `probes.mjs` under
`.cache/test-strength/checker-routes/` before invoking them.

```sh
npm run build
mkdir -p .cache/test-strength/checker-routes
python3 - <<'PYBASE'
import hashlib, json, pathlib, subprocess
root = pathlib.Path('.cache/test-strength/checker-routes')
files = [pathlib.Path('src/layout/stages/edge-routes.ts')]
files += sorted(pathlib.Path('test/unit').rglob('*.test.ts'))
baseline = {'sourceRevision': subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip(),
            'sourceTestHashes': {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}}
(root / 'baseline.json').write_text(json.dumps(baseline, indent=2) + '\n')
PYBASE
/usr/bin/time -p -o .cache/test-strength/checker-routes/time.txt \
  npx stryker run --mutate 'src/layout/stages/edge-routes.ts' \
  --reporters clear-text,json --coverageAnalysis perTest \
  --concurrency 4 --timeoutMS 20000 \
  > .cache/test-strength/checker-routes/run.log 2>&1
cp reports/mutation/mutation.json .cache/test-strength/checker-routes/mutation.json
python3 .cache/test-strength/checker-routes/summarize.py
node .cache/test-strength/checker-routes/probes.mjs
```

The actual run used an ignored configuration copy with the same settings and
`jsonReporter.fileName` pointing directly to the cache report. The unchanged
weekly configuration supplies the all-suite Vitest config in both commands.

The recount validates source equality and all saved hashes before counting.
A fresh run emits review candidates; inspect every candidate manually before
saving `survivors.json`. The script validates that manual list and counts
classes when present. The probes transpile replacements in memory; they never
edit source files. Their equivalent-mutant ids belong to this recorded run
and must be reassessed if source or tool versions change.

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

```js
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import assert from "node:assert/strict";
const root = path.dirname(new URL(import.meta.url).pathname);
const report = JSON.parse(fs.readFileSync(path.join(root, "mutation.json")));
const file = "src/layout/stages/edge-routes.ts";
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
  const base = pathToFileURL(path.resolve("dist/layout/stages/edge-routes.js"));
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
const boxes = [
  ["a", [0, 0, 10, 10]],
  ["b", [20, 0, 10, 10]],
];
function add(name, lines, expected, options = {}) {
  const routes = [{ id: "ab", from: "a", to: "b", lines, ...options.route }];
  const input = {
    routes,
    boxes: options.boxes ?? boxes,
    size: options.size ?? 2,
    tolerance: options.tolerance ?? 0.125,
  };
  const call = (fn) =>
    fn(input.routes, new Map(input.boxes), input.size, input.tolerance);
  assert.deepEqual(call(original.routeDefects), expected, name);
  cases.push({ name, input, expected });
}
add(
  "valid",
  [
    [
      [10, 5],
      [20, 5],
    ],
  ],
  [],
);
add("no segments", [], [{ edge: "ab", kind: "empty" }]);
add(
  "connected pieces",
  [
    [
      [10, 5],
      [15, 5],
    ],
    [
      [15, 5],
      [20, 5],
    ],
  ],
  [],
);
add(
  "break at tolerance",
  [
    [
      [10, 5],
      [15, 5],
    ],
    [
      [15.125, 5],
      [20, 5],
    ],
  ],
  [],
);
add(
  "break over tolerance",
  [
    [
      [10, 5],
      [15, 5],
    ],
    [
      [15.25, 5],
      [20, 5],
    ],
  ],
  [{ edge: "ab", kind: "disconnected" }],
);
add(
  "attach at tolerance",
  [
    [
      [10, 5],
      [19, 5],
    ],
  ],
  [],
  { size: 2.5 },
);
add(
  "attach over tolerance",
  [
    [
      [10, 5],
      [18.75, 5],
    ],
  ],
  [{ edge: "ab", kind: "detached", end: "to", gap: 0.5 }],
  { size: 2.5 },
);
add(
  "source missing box",
  [
    [
      [-3, 5],
      [20, 5],
    ],
  ],
  [],
  { boxes: boxes.slice(1) },
);
add(
  "target missing box",
  [
    [
      [10, 5],
      [24, 5],
    ],
  ],
  [],
  { boxes: boxes.slice(0, 1) },
);
add(
  "both boxes missing",
  [
    [
      [-3, 5],
      [24, 5],
    ],
  ],
  [],
  { boxes: [] },
);
add(
  "source depth",
  [
    [
      [5, 5],
      [20, 5],
    ],
  ],
  [{ edge: "ab", kind: "penetrates", node: "a", depth: 2.5 }],
);
add(
  "target depth",
  [
    [
      [10, 5],
      [25, 5],
    ],
  ],
  [{ edge: "ab", kind: "penetrates", node: "b", depth: 2.5 }],
);
add(
  "depth at tolerance",
  [
    [
      [9.875, 5],
      [20, 5],
    ],
  ],
  [],
);
add(
  "depth over tolerance",
  [
    [
      [9.75, 5],
      [20, 5],
    ],
  ],
  [{ edge: "ab", kind: "penetrates", node: "a", depth: 0.125 }],
);
add(
  "corner chord",
  [
    [
      [10, 0],
      [0, 10],
      [-5, 10],
      [-5, -5],
      [20, -5],
      [20, 5],
    ],
  ],
  [{ edge: "ab", kind: "penetrates", node: "a", depth: 2.5 }],
);
add(
  "self loop once",
  [
    [
      [10, 5],
      [5, 5],
      [10, 5],
    ],
  ],
  [{ edge: "ab", kind: "penetrates", node: "a", depth: 2.5 }],
  { route: { to: "a" } },
);

add(
  "connected after three vertices",
  [
    [
      [10, 5],
      [12, 7],
      [15, 5],
    ],
    [
      [15, 5],
      [20, 5],
    ],
  ],
  [],
);

// x=-2+4t, y=-2+10t. The left and bottom insets meet at t=6/7:
// depth=10/7 drawing units, or 5/7 em at size 2.
add(
  "asymmetric interior maximum",
  [
    [
      [-2, -2],
      [2, 8],
    ],
  ],
  [
    { edge: "ab", kind: "detached", end: "from", gap: 1.414 },
    { edge: "ab", kind: "penetrates", node: "a", depth: 0.714 },
  ],
  { boxes: [["a", [0, 0, 10, 8]]], route: { to: "a" } },
);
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
  const observations = cases.map((c) => {
    const run = (fn) =>
      fn(
        c.input.routes,
        new Map(c.input.boxes),
        c.input.size,
        c.input.tolerance,
      );
    return {
      name: c.name,
      original: observe(() => run(original.routeDefects)),
      mutant: observe(() => run(mutant.routeDefects)),
    };
  });
  const distinctions = observations.filter(
    (o) => JSON.stringify(o.original) !== JSON.stringify(o.mutant),
  );
  const equivalent = ["37", "47"].includes(m.id);
  assert.equal(distinctions.length > 0, !equivalent, m.id);
  results.push({
    id: m.id,
    observations,
    distinctions: distinctions.map((o) => o.name),
  });
}
const output = { originalCases: cases.length, cases, results };
fs.writeFileSync(
  path.join(root, "probes.json"),
  JSON.stringify(output, null, 2) + "\n",
);
console.log(
  JSON.stringify({
    originalCases: cases.length,
    distinctions: results.map((r) => ({ id: r.id, cases: r.distinctions })),
  }),
);
```
