# Coordinate-domain and checker-option mutation baseline

Partial checker rerun measured on 5 December 2026 at source revision
`97e5298597b89498efcf212c91cfef8c4d1c4ff3`. These two recently added modules
had no fresh mutation baseline. The other eight requested checker modules and
the relation group still need measurement; this is not a completed third group.
Production code, unit tests, weekly mutation settings and thresholds are unchanged.

## Run and results

Stryker used both suites through `vitest.all.config.ts`, per-test coverage,
four workers and a 20,000 ms timeout allowance. All static mutants were included
(two of 74). The initial run passed 985 tests in 143 seconds. External wall time
was **834.83 seconds (13 min 54.83 s)**; Stryker reported 13 min 52 s internally.
Node was 24.12.0 on Linux, with 22 logical CPUs available. Full verification,
related tests and a fast-suite budget check overlapped this run; its time is an
observed cost, not an isolated benchmark or a comparison of worker counts.

| Module                                | Mutants | Killed | Timed out | Survived | No coverage |  Score |
| ------------------------------------- | ------: | -----: | --------: | -------: | ----------: | -----: |
| `src/layout/stages/contact-inputs.ts` |      48 |     42 |         0 |        6 |           0 | 87.50% |
| `src/layout/stages/finite-domain.ts`  |      26 |     21 |         0 |        5 |           0 | 80.77% |
| Total                                 |      74 |     63 |         0 |       11 |           0 | 85.14% |

Score is `(killed + timed out) / mutants`. There were no ignored mutants or
compile errors. The complete-group count stays two of four; reviewed undetected
mutants increase from 73 to 84 (77 survivors and seven without coverage).

## Manual classification

Every survivor was reviewed against the exact source replacement and the tests
that cover it. Categories explain the missing distinction, not the mutator type.

| Module         | Equivalent | Untested branch | Snapshot/exact value | Missing oracle | Unread message | Total |
| -------------- | ---------: | --------------: | -------------------: | -------------: | -------------: | ----: |
| Contact inputs |          1 |               0 |                    0 |              2 |              3 |     6 |
| Finite domain  |          0 |               3 |                    0 |              0 |              2 |     5 |
| Total          |          1 |               3 |                    0 |              2 |              5 |    11 |

All three untested input partitions are in `finite-domain.ts`:

- Mutant 55, line 20, changes the inclusive coordinate limit to strict less-than.
  A coordinate exactly at 10⁹ must pass, but no existing test distinguishes it.
- Mutant 74, line 39, checks `y - h` instead of `y + h`. Tests reject horizontal
  extent overflow; they do not independently reject vertical extent overflow.
- Mutant 78, line 43, removes the step-coordinate loop. Invalid positions in
  either `steps` or `nodeSteps` lack rejection witnesses; both branches were
  distinguished separately by the research probes.

Both missing-oracle survivors are in `contact-inputs.ts`, line 20:

- Mutant 36 removes threshold-overflow rejection.
- Mutant 37 replaces the OR with AND, allowing just one threshold to overflow.

The existing test uses `textSize: 1e300, margin: 1e10` on the first book map
and checks only `RangeError` through all three checker entry points. The
original shared input function rejects threshold overflow. Both mutants instead
reach geometry conversion, which rejects the enormous label box named `shared`
with the same error class. The test executes the missing check's input, but
accepts a failure from a different check. Direct threshold probes distinguish
both mutants, including margin-only and tolerance-only overflow with text size 2.
This classification concerns the absent failure oracle, rather than a wholly
unexecuted branch. Original code rejects every invalid probe correctly.

The five message survivors preserve rejection:

- Contact-input mutants 21 and 22, line 11, delete `>` or `>=` from the error.
  The existing message-prefix assertion reads neither marker.
- Contact-input mutant 41, line 21, deletes the overflow message; the test
  reads only the exception class.
- Finite-domain mutants 67 and 80, lines 36 and 44, remove the viewBox or step
  context from the diagnostic. No test reads those contexts.

The one equivalent mutant is contact-input mutant 6, line 8: replace the
`typeof value === "number"` operand with true. `Number.isFinite(value)` already
implies the operand for JavaScript values, so the remaining conjunction has
identical acceptance. Thirty-three option samples agree; the implication,
rather than those samples, justifies equivalence. There is only one equivalent
case in this slice. No survivor belongs to the snapshot/exact-value class.

## What this adds to the recommendation

The three domain survivors support generated boundary checks across every drawn
shape and coordinate/extent slot, including exact-limit acceptance and both step
collections. The two overflow survivors show why a negative test must establish
which validation rejected the input; a later exception can conceal a missing
check. Follow-ups should use fast-check properties and independent condition
pairs for compound guards, as the author requires. No test is rewritten here,
and no mutation floor follows from this partial checker sample.

The research probes apply replacements in memory after TypeScript transpilation;
production files are never changed. They distinguish all ten non-equivalent
survivors in 17 observations and compare 33 equivalent-mutant samples. An initial
probe accidentally used the small generic fixture for the downstream-error
comparison; that fixture returns instead of throwing under mutation. Switching
to the exact first-book fixture used by the existing test reproduces the masked
`RangeError`. This was a research-harness correction, not a production defect.

## Reproduction and raw files

Run from the repository root with locked dependencies installed:

```sh
npm run build
mkdir -p .cache/test-strength/checker-domain
python3 - <<'PYBASE'
import hashlib, json, pathlib, subprocess
root = pathlib.Path('.cache/test-strength/checker-domain')
files = [pathlib.Path('src/layout/stages/finite-domain.ts'),
         pathlib.Path('src/layout/stages/contact-inputs.ts')]
files += sorted(pathlib.Path('test/unit').rglob('*.test.ts'))
baseline = {'sourceRevision': subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip(),
            'sourceTestHashes': {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}}
(root / 'baseline.json').write_text(json.dumps(baseline, indent=2) + '\n')
PYBASE
/usr/bin/time -p -o .cache/test-strength/checker-domain/time.txt \
  npx stryker run \
  --mutate 'src/layout/stages/{finite-domain,contact-inputs}.ts' \
  --reporters clear-text,json --coverageAnalysis perTest \
  --concurrency 4 --timeoutMS 20000 \
  > .cache/test-strength/checker-domain/run.log 2>&1
cp reports/mutation/mutation.json .cache/test-strength/checker-domain/mutation.json
python3 .cache/test-strength/checker-domain/summarize.py
node .cache/test-strength/checker-domain/probes.mjs
```

The actual run used an ignored configuration copy with identical settings and
`jsonReporter.fileName` pointing directly to the cache report. The command above
uses the standard output location and then copies it. Do not use `--ignoreStatic`.
Save the scripts below at the named cache paths before running their commands.

Raw `mutation.json`, `survivors.json` (file, line, mutator, classification and
handwritten reason), `class-counts.json`, `review-candidates.json`, `counts.json`,
`probes.json`, baseline, environment, config, timing and logs remain under
`.cache/test-strength/checker-domain/`. The summary checks the two source hashes
and all 220 unit-test hashes; it never guesses classes. The class table and
per-mutant explanations above are the manual record if the ignored cache is lost.

`summarize.py`:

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

`probes.mjs`:

```js
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import assert from "node:assert/strict";
const root = path.dirname(new URL(import.meta.url).pathname);
const report = JSON.parse(fs.readFileSync(path.join(root, "mutation.json")));
async function moduleAt(file, id) {
  let source = report.files[file].source;
  if (id) {
    const m = report.files[file].mutants.find((m) => m.id === id);
    const offset = (p) =>
      source
        .split("\n")
        .slice(0, p.line - 1)
        .reduce((n, l) => n + l.length + 1, 0) +
      p.column -
      1;
    source =
      source.slice(0, offset(m.location.start)) +
      m.replacement +
      source.slice(offset(m.location.end));
  }
  let js = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2023,
    },
  }).outputText;
  const base = pathToFileURL(
    path.resolve(file.replace(/^src\//, "dist/").replace(/\.ts$/, ".js")),
  );
  js = js.replace(
    /from (["'])(\.[^"']+)\1/g,
    (_, q, relative) => `from ${q}${new URL(relative, base).href}${q}`,
  );
  return import(
    "data:text/javascript;base64," + Buffer.from(js).toString("base64")
  );
}
import { ResolvedMapSchema } from "../../../dist/schema.js";
const fixture = ResolvedMapSchema.parse(
  JSON.parse(fs.readFileSync("test/fixtures/book-maps.json"))[0].map,
);
const cf = "src/layout/stages/contact-inputs.ts";
const ff = "src/layout/stages/finite-domain.ts";
const contacts = await moduleAt(cf);
const finite = await moduleAt(ff);
const results = [];
function observe(fn) {
  try {
    const value = fn();
    return {
      outcome: "returned",
      value: JSON.parse(
        JSON.stringify(value, (_, v) =>
          typeof v === "number" && !Number.isFinite(v) ? String(v) : v,
        ),
      ),
    };
  } catch (error) {
    return { outcome: "threw", name: error.name, message: error.message };
  }
}
for (const id of ["21", "22", "41", "36", "37"]) {
  const mutant = await moduleAt(cf, id);
  const options =
    id === "21"
      ? { textSize: 0 }
      : id === "22"
        ? { margin: -1 }
        : { textSize: 1e300, margin: 1e10 };
  const original = observe(() => contacts.checkThresholds(options));
  const changed = observe(() => mutant.checkThresholds(options));
  assert.notDeepEqual(original, changed);
  results.push({ id, scope: "thresholds", options, original, mutant: changed });
  if (["36", "37"].includes(id)) {
    const originalInput = observe(() =>
      contacts.contactInputs(fixture, fixture, options),
    );
    const changedInput = observe(() =>
      mutant.contactInputs(fixture, fixture, options),
    );
    assert.equal(originalInput.name, "RangeError");
    assert.equal(changedInput.name, "RangeError");
    assert.match(originalInput.message, /thresholds overflow/);
    assert.doesNotMatch(changedInput.message, /thresholds overflow/);
    results.push({
      id,
      scope: "shared checker input",
      original: originalInput,
      mutant: changedInput,
    });
    for (const name of ["margin", "tolerance"]) {
      const moderate = { textSize: 2, [name]: Number.MAX_VALUE };
      const before = observe(() => contacts.checkThresholds(moderate));
      const after = observe(() => mutant.checkThresholds(moderate));
      assert.equal(before.outcome, "threw");
      assert.equal(after.outcome, "returned");
      results.push({
        id,
        scope: "one threshold overflows",
        options: moderate,
        original: before,
        mutant: after,
      });
    }
  }
}
const equivalent = await moduleAt(cf, "6");
for (const value of [
  0,
  -1,
  1,
  2,
  NaN,
  Infinity,
  -Infinity,
  "12",
  null,
  {},
  false,
]) {
  for (const name of ["textSize", "margin", "tolerance"])
    assert.deepEqual(
      observe(() => contacts.checkThresholds({ [name]: value })),
      observe(() => equivalent.checkThresholds({ [name]: value })),
    );
}
const empty = () => ({
  nodes: [],
  labels: [],
  edges: [],
  steps: [],
  nodeSteps: [],
});
const limit = finite.COORDINATE_LIMIT;
for (const id of ["55", "67", "74", "78", "80"]) {
  const mutant = await moduleAt(ff, id);
  for (const branch of id === "78" ? ["steps", "nodeSteps"] : ["one"]) {
    const shapes = empty();
    let viewBox = [1, 1];
    if (id === "55") viewBox = [limit, 1];
    if (id === "67") viewBox = [limit + 1, 1];
    if (id === "74") shapes.nodes = [{ id: "a", box: [0, limit - 1, 1, 10] }];
    if (id === "78") shapes[branch] = [{ id: branch, at: [limit + 1, 0] }];
    if (id === "80") shapes.steps = [{ id: "badge", at: [limit + 1, 0] }];
    const original = observe(() =>
      finite.requireFiniteDrawing(shapes, viewBox),
    );
    const changed = observe(() => mutant.requireFiniteDrawing(shapes, viewBox));
    assert.notDeepEqual(original, changed);
    if (["67", "80"].includes(id)) {
      assert.equal(original.name, "RangeError");
      assert.equal(changed.name, "RangeError");
    } else assert.notEqual(original.outcome, changed.outcome);
    results.push({ id, branch, shapes, viewBox, original, mutant: changed });
  }
}
fs.writeFileSync(
  path.join(root, "probes.json"),
  JSON.stringify(
    {
      equivalentSamples: 33,
      distinguishingObservations: results.length,
      results,
    },
    null,
    2,
  ) + "\n",
);
console.log(
  JSON.stringify({
    equivalentSamples: 33,
    distinguishingObservations: results.length,
  }),
);
```

## Validation

`UNIT_TEST_BUDGET_SECONDS=60 npm run verify` passed after the report was written,
including typecheck, lint, 1,733 fast tests (13.5 seconds), dependency, schema,
API, contract, size, package and demo checks. An earlier verification inherited
a 120-second environment override; both a separate fast-suite rerun (15.8 seconds)
and the final full verification used the required 60-second budget.
`npx vitest related src/layout/stages/finite-domain.ts src/layout/stages/contact-inputs.ts --run`
passed 801 tests in 77 files in 8.01 seconds. No production or test changes,
drawing changes, sketch scorer or browser tests are involved.
