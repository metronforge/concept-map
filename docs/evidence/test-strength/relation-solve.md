# Relation solver wrapper mutation baseline

Fresh relation-group slice, 5 December 2026; report only.

## Results

Source revision: 6b5efed56895653bf6c94a3802e829bb59d391e9. Both unit suites ran
through `vitest.all.config.ts`, per-test coverage, four workers, static mutants
retained and a 20,000 ms additional timeout allowance. No static mutants were
generated. Initial pass: 881 tests in 115 seconds. External wall time:
**358.45 seconds**; Stryker reported 5 min 56 s internally. Node 24.12.0, Linux, 22 logical CPUs.

| Module                                 | Mutants | Killed | Timed out | Survived | No coverage |  Score |
| -------------------------------------- | ------: | -----: | --------: | -------: | ----------: | -----: |
| `src/layout/relations/stated-solve.ts` |      80 |     62 |         2 |       13 |           3 | 80.00% |

Score is (killed + timed out) / generated. No ignored mutants or errors occurred. Timeouts change the missing-position guard in `moved`; they are not assertion failures. Fresh
relation modules increase from eight to **nine**; measured groups remain three
of four. Reviewed undetected mutants increase from 229 to **245**: 220 survivors
and 25 uncovered replacements. Six earlier parser runner errors remain inconclusive.
All sixteen prior recounts/provenance checks are unchanged.

## Manual review

| Equivalent | Untested branch | Snapshot/exact value | Missing oracle | Unread message | Total |
| ---------: | --------------: | -------------------: | -------------: | -------------: | ----: |
|          0 |              10 |                    0 |              6 |              0 |    16 |

Every replacement and witness was reviewed; no production bug was demonstrated.
Eighteen real probes pass explicit original expectations; seven mutants differ in
**16 real observations**. Sixty-four controlled dependency cases pass original
selection/subject/pin/movement assertions. All sixteen differ in **356 synthetic observations**, including traces. Of the combined 372 observations, 156
change returned values. Synthetic results do not establish public reachability.

- **Untested branch:** IDs 27–29 change default-gap selection. Their 25 witnesses
  miss distinguishing boundaries; omitted exact gaps on both axes/directions expose them.
- **Missing oracle:** six survivors among IDs 52–59 retry after first success or
  contradiction. Dual-axis pinned contradictions change certificate selection for four.
  Feasibility properties accept either proof; IDs 54/56 differ only with controlled
  order-dependent solvers here. No real drawing difference is established for them.
- **Untested branch:** IDs 67/69 discard a second-order contradiction after initial
  refusal. Their 152 witnesses miss that sequence; synthetic probes distinguish it.
- **Untested branch:** IDs 71/75/77–79 bypass or damage certificate rejection.
  Suite producers supply valid certificates; rejection is uncovered. A controlled
  false checker distinguishes them. ID 79 erases text on an absent input partition,
  rather than an unread message on an executed branch.

Follow up with fast-check for default gaps and first-result preservation, and
MC/DC for changed compound guards. No tests or thresholds changed. No drawing
changes, affected scorers or browser tests. Full verification passed (1,733 fast
tests, 14.1 s, explicit 60 s budget); 723 related tests passed in 6.27 s.

## Reproduction

Run from the repository root with locked dependencies. Save scripts at the named
cache paths; these are research probes, not added tests. Raw reports stay ignored.

```sh
npm run build
mkdir -p .cache/test-strength/relation-solve
python3 - <<'PYBASE'
import hashlib,json,pathlib,subprocess
r=pathlib.Path('.cache/test-strength/relation-solve')
files=[pathlib.Path('src/layout/relations/stated-solve.ts'),*sorted(pathlib.Path('test/unit').rglob('*.test.ts'))]
(r/'baseline.json').write_text(json.dumps({
 'sourceRevision':subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip(),
 'sourceTestHashes':{str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in files}},indent=2)+'\n')
PYBASE
/usr/bin/time -f '%e' -o .cache/test-strength/relation-solve/time.txt \
  npx stryker run .cache/test-strength/relation-solve/stryker.config.json
python3 .cache/test-strength/relation-solve/summarize.py
python3 .cache/test-strength/relation-solve/review.py
python3 .cache/test-strength/relation-solve/summarize.py
node .cache/test-strength/relation-solve/probes.mjs
```

### `.cache/test-strength/relation-solve/stryker.config.json`

```json
{
  "$schema": "./node_modules/@stryker-mutator/core/schema/stryker-schema.json",
  "testRunner": "vitest",
  "mutate": ["src/layout/relations/stated-solve.ts"],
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
    "fileName": ".cache/test-strength/relation-solve/mutation.json"
  }
}
```

### `.cache/test-strength/relation-solve/summarize.py`

```python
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
tests = {t['id']: {'file': filename, 'name': t['name']}
         for filename, data in report['testFiles'].items() for t in data['tests']}
witnesses = [{'id': m['id'], 'tests': [tests[i] for i in m['tests']]}
             for m in candidates]
(root / 'coverage-witnesses.json').write_text(json.dumps(witnesses, indent=2)+'\n')
print(json.dumps({'sourceTestHashes': len(baseline['sourceTestHashes']),
    'staticMutants': sum(m.get('static', False) for d in report['files'].values()
                         for m in d['mutants'])}))
```

### `.cache/test-strength/relation-solve/review.py`

```python
"""Manual review of exact replacements and their execution witnesses."""
import json,pathlib
r=pathlib.Path(__file__).parent
reasons={
 '27':('untested branch','Always uses rankGap. The 25 witnesses omit a distinguishing default-gap boundary on the cross axis; real exact-gap probes distinguish it.'),
 '28':('untested branch','Always uses crossGap. Existing equal-spacing witnesses leave enough space; real exact default rank-gap probes distinguish it.'),
 '29':('untested branch','Swaps rank and cross gaps. Both directional default-gap boundaries distinguish it; witnesses do not assert these boundaries.'),
 '52':('missing oracle','Always retries the other axis after success or contradiction. Existing verdict properties do not preserve the first result; real dual-axis contradictions change the selected certificate.'),
 '53':('missing oracle','An impossible placed-and-contradiction conjunction always retries. Real dual-axis contradictions change which certificate is returned; current assertions accept either.'),
 '54':('missing oracle','Retries after a successful first order. Covering tests check feasibility and selected coordinates but lack a first-success preservation oracle. A synthetic axis solver with order-dependent placements distinguishes this; public reachability is not demonstrated.'),
 '56':('missing oracle','An empty placed tag causes retry after success. A controlled dependency trace and outcome distinguish it; no real drawing difference was established by the research cases.'),
 '57':('missing oracle','Retries after a first contradiction. Real inputs contradictory on both axes change the certificate axis; current tests do not establish first-proof preservation.'),
 '59':('missing oracle','An empty contradiction tag causes a second attempt after a first contradiction. Dual-axis pinned alignments distinguish returned certificates.'),
 '67':('untested branch','Discards a contradiction from the second order in favor of the initial branch or undecided result. Synthetic outcome sequences distinguish this; a real producer witness for this sequence is not established.'),
 '69':('untested branch','An empty second contradiction tag discards that proof. Existing 152 execution witnesses do not distinguish initial refusal followed by a contradiction; synthetic sequences do.'),
 '71':('untested branch','Disables the independent final certificate guard. Existing executions return valid certificates and the rejection arm is uncovered; a synthetic false checker distinguishes rejection.'),
 '75':('untested branch','An empty contradiction tag bypasses final validation. Invalid producer certificates are absent from the suite; controlled checker rejection distinguishes the replacement.'),
 '77':('untested branch','The uncovered invalid-certificate fallback becomes an empty object. Synthetic certificate rejection distinguishes its result shape; public reachability is not established.'),
 '78':('untested branch','The uncovered fallback loses its undecided status. Synthetic checker rejection distinguishes the required tag.'),
 '79':('untested branch','The rejection diagnostic is erased on an entirely uncovered input partition. Classified as absent rejection input, rather than an unread message on an executed branch.'),
}
review=json.loads((r/'review-candidates.json').read_text())
assert {m['id'] for m in review}==reasons.keys()
for m in review:m['classification'],m['reason']=reasons[m['id']]
(r/'survivors.json').write_text(json.dumps(review,indent=2)+'\n')
```

### `.cache/test-strength/relation-solve/setup.mjs`

```js
import fs from "node:fs/promises";
import ts from "typescript";
import path from "node:path";
import { pathToFileURL } from "node:url";
export const root = ".cache/test-strength/relation-solve";
export async function moduleOf(source, mocked = false) {
  let js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ES2022,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  if (mocked)
    js = js
      .replace(
        /import \{ solveAxis \}[^;]+;/,
        "const solveAxis=(s)=>globalThis.__solveProbe.axis(s);",
      )
      .replace(
        /import \{ checkStatedCertificate \}[^;]+;/,
        "const checkStatedCertificate=(...args)=>globalThis.__solveProbe.check(...args);",
      );
  js = js.replace(
    /from "([.][^"]+)"/g,
    (_, p) =>
      `from "${pathToFileURL(path.resolve("dist/layout/relations", p)).href}"`,
  );
  return import(
    `data:text/javascript;base64,${Buffer.from(js).toString("base64")}`
  );
}
export const input = () => ({
  boxes: { a: [0, 0, 40, 20], b: [80, 80, 60, 30], c: [240, 0, 40, 20] },
  direction: "down",
  lanes: [],
  pins: [],
  sameRank: [],
  rankGap: 64,
  crossGap: 32,
});
export const hint = (h) => ({
  strength: "required",
  origin: "stated",
  path: "hint",
  ...h,
});
export function result(fn, args) {
  try {
    return { value: fn(...structuredClone(args)) };
  } catch (e) {
    return { error: e.message };
  }
}
```

### `.cache/test-strength/relation-solve/probes.mjs`

```js
import fs from "node:fs/promises";
import assert from "node:assert/strict";
import { isDeepStrictEqual as eq } from "node:util";
import { root, moduleOf, input, hint, result } from "./setup.mjs";
const report = JSON.parse(await fs.readFile(`${root}/mutation.json`, "utf8"));
const [file, data] = Object.entries(report.files)[0];
const realCases = [];
for (const direction of ["down", "right"]) {
  const base = { ...input(), direction };
  realCases.push([`empty/${direction}`, base, []]);
  for (const kind of ["relation", "between", "align", "equalSpacing"]) {
    const h = hint(
      kind === "relation"
        ? { kind, node: "b", of: "a", side: "right", gap: 32, exact: true }
        : kind === "between"
          ? { kind, node: "b", of: ["a", "c"], at: [1, 2], axes: ["x"] }
          : kind === "align"
            ? { kind, nodes: ["a", "b"], same: "y", anchor: "start" }
            : { kind, nodes: ["a", "b", "c"], axis: "x" },
    );
    realCases.push([`${kind}/${direction}`, base, [h]]);
  }
  const pinned = {
    ...base,
    pins: [
      { node: "a", at: [20, 10], path: "pin-a" },
      { node: "b", at: [110, 95], path: "pin-b" },
    ],
  };
  realCases.push([
    `contradiction/${direction}`,
    pinned,
    [hint({ kind: "align", nodes: ["a", "b"], same: "x", anchor: "start" })],
  ]);
}
for (const direction of ["down", "right"]) {
  for (const side of ["right", "below"])
    realCases.push([
      `default-gap/${direction}/${side}`,
      { ...input(), direction },
      [hint({ kind: "relation", node: "b", of: "a", side, exact: true })],
    ]);
  const i = {
    ...input(),
    direction,
    pins: [
      { node: "a", at: [20, 10], path: "a-pin" },
      { node: "b", at: [110, 95], path: "b-pin" },
    ],
  };
  realCases.push([
    `double-contradiction/${direction}`,
    i,
    ["x", "y"].map((same) =>
      hint({
        kind: "align",
        nodes: ["a", "b"],
        same,
        anchor: "start",
        path: `align-${same}`,
      }),
    ),
  ]);
}
const mockCases = [];
for (const direction of ["down", "right"])
  for (const first of ["placed", "branch", "undecided", "contradiction"])
    for (const second of ["placed", "branch", "undecided", "contradiction"])
      for (const valid of [true, false])
        mockCases.push({ direction, first, second, valid });
const hints = [
  hint({ kind: "relation", node: "b", of: "a", side: "right", gap: 32 }),
  hint({ kind: "between", node: "b", of: ["a", "c"], at: [1, 2], axes: ["x"] }),
  hint({ kind: "align", nodes: ["a", "b", "c"], same: "y" }),
  hint({ kind: "equalSpacing", nodes: ["a", "b", "c"], axis: "x" }),
];
function runMock(mod, c) {
  const calls = [];
  let checked = 0;
  const i = {
    ...input(),
    direction: c.direction,
    pins: [{ node: "a", at: [20, 10], path: "pin" }],
  };
  globalThis.__solveProbe = {
    axis(s) {
      const n = calls.length;
      const attempt = c.first === "placed" ? (n < 2 ? 0 : 1) : n === 0 ? 0 : 1;
      const status = attempt === 0 ? c.first : c.second;
      calls.push({
        axis: s.options.axis,
        boxes: structuredClone(s.options.boxes),
        subjects: s.subjects,
        released: [...s.options.released],
        deferred: [...s.options.deferred],
        engine: s.options.engine,
        deferrable: s.deferrable,
        authored: s.options.authored,
      });
      return status === "placed"
        ? {
            status,
            positions: new Map([
              [
                "b",
                s.options.axis === "x"
                  ? s.deferrable
                    ? 100
                    : 123
                  : s.deferrable
                    ? 456
                    : 400,
              ],
            ]),
          }
        : status === "contradiction"
          ? {
              status,
              paths: [`attempt${attempt}`],
              certificate: { axis: s.options.axis },
            }
          : { status, axis: s.options.axis, reason: `attempt${attempt}` };
    },
    check() {
      checked++;
      return c.valid;
    },
  };
  return { ...result(mod.placeStated, [i, hints]), calls, checked };
}
const original = await moduleOf(data.source),
  mockOriginal = await moduleOf(data.source, true);
const originals = realCases.map(([name, i, h]) =>
  result(original.placeStated, [i, h]),
);
for (const [k, [name, i]] of realCases.entries()) {
  const o = originals[k];
  assert(!o.error, name);
  assert.equal(
    o.value.status,
    name.includes("contradiction") ? "contradiction" : "placed",
    name,
  );
  if (name.startsWith("default-gap")) {
    const axis = name.endsWith("right") ? 0 : 1;
    const rank = i.direction === "right" ? 0 : 1;
    assert.equal(
      o.value.boxes.b[axis] - o.value.boxes.a[axis] - i.boxes.a[axis + 2],
      axis === rank ? 64 : 32,
      name,
    );
  }
  if (name.startsWith("empty")) assert(eq(o.value.boxes, i.boxes), name);
}
const mockOriginals = mockCases.map((c) => runMock(mockOriginal, c));
for (const [k, c] of mockCases.entries()) {
  const o = mockOriginals[k],
    rank = c.direction === "right" ? "x" : "y";
  assert.equal(o.calls[0].axis, rank);
  const chosen = ["placed", "contradiction"].includes(c.first)
    ? c.first
    : ["placed", "contradiction"].includes(c.second)
      ? c.second
      : c.first;
  assert.equal(
    o.value.status,
    chosen === "contradiction" && !c.valid ? "undecided" : chosen,
  );
  assert.equal(o.checked, chosen === "contradiction" ? 1 : 0);
  assert.deepEqual(o.calls[0].subjects, ["b", "b", "b", "c", "b", "c"]);
  assert.deepEqual(o.calls[0].released, ["a"]);
  assert.equal(o.calls[0].deferrable, true);
  if (chosen === "placed") {
    const rankFirst = c.first === "placed" ? rank : rank === "x" ? "y" : "x";
    assert.deepEqual(
      o.value.boxes.b,
      rankFirst === "x" ? [100, 400, 60, 30] : [123, 456, 60, 30],
    );
  }
}
const offset = (p) =>
  data.source
    .split("\n")
    .slice(0, p.line - 1)
    .reduce((n, s) => n + s.length + 1, 0) +
  p.column -
  1;
const observations = [];
for (const m of data.mutants.filter((m) =>
  ["Survived", "NoCoverage"].includes(m.status),
)) {
  const source =
    data.source.slice(0, offset(m.location.start)) +
    (m.mutatorName === "ArrowFunction" ? m.replacement : `(${m.replacement})`) +
    data.source.slice(offset(m.location.end));
  const real = await moduleOf(source),
    mock = await moduleOf(source, true);
  const differences = [];
  realCases.forEach(([name, i, h], k) => {
    const actual = result(real.placeStated, [i, h]);
    if (!eq(actual, originals[k]))
      differences.push({
        mode: "real",
        case: name,
        expected: originals[k],
        actual,
      });
  });
  mockCases.forEach((c, k) => {
    const actual = runMock(mock, c);
    if (!eq(actual, mockOriginals[k]))
      differences.push({
        mode: "synthetic-dependencies",
        case: c,
        expected: mockOriginals[k],
        actual,
      });
  });
  observations.push({ id: m.id, differences });
}
await fs.writeFile(
  `${root}/probes.json`,
  JSON.stringify(
    {
      realCases: realCases.length,
      syntheticCases: mockCases.length,
      observations,
    },
    null,
    2,
  ) + "\n",
);
console.log(
  JSON.stringify(
    observations.map((o) => ({
      id: o.id,
      real: o.differences.filter((d) => d.mode === "real").length,
      synthetic: o.differences.filter((d) => d.mode !== "real").length,
    })),
  ),
);
```
