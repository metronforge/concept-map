# SVG path parser mutation baseline

Fresh research measured on 5 December 2026, after the overlap-gap fix in #218.
Before this slice, nine checker modules were freshly measured and 153 undetected
mutants had been reviewed across all groups. This slice adds the tenth checker
module and eight manual reviews, bringing that total to **161** (147 survivors,
fourteen uncovered). All requested checker files now have fresh runs, so three
of four groups are measured; six parser mutants remain inconclusive runner errors.
The relation-stage group is still pending. No production code or tests change.

## Run and results

Measured revision: `45c83c6504a3ca163f0e657b2bc4013d0ec4bd9f`.
Stryker used both suites (`vitest.all.config.ts`), per-test coverage, four workers,
a 20,000 ms timeout allowance, and **100 static mutants**, which were retained.
The initial unmutated pass passed 997 tests in 144 seconds. External wall time
was **1,068.21 seconds (17 min 48.21 s)**; Stryker reported 17 min 46 s internally.
Node was 24.12.0 on Linux with 22 logical CPUs visible. Build, typecheck, lint
and related tests overlapped the run; this is observed cost, not an isolated
comparison with a cheaper mode. Weekly mutation settings remain unchanged.

| Module                             | Mutants | Killed | Timed out | Survived | No coverage | Runner errors |  Score |
| ---------------------------------- | ------: | -----: | --------: | -------: | ----------: | ------------: | -----: |
| `src/layout/stages/path-syntax.ts` |     125 |    108 |         3 |        8 |           0 |             6 | 93.28% |

Stryker's score is `(killed + timed out) / (all - errors)` here: 111/119.
Across all 125 generated mutants, 111/125 (88.80%) were detected; do not interpret
six errors as kills or equivalents. No compile errors or ignored mutants occurred.
The command exited successfully. All ten checker modules together have 810
mutants: 713 killed, three timed out, 81 survived, seven uncovered, six errors.

Runner-error ids 26, 35, 41, 43, 45 and 118 alter scanner progress, argument-loop
execution or construction of segments. Each exhausted Stryker's two worker
restart attempts with a Vitest worker exit, mostly in `sketch-route.slow.test.ts`;
id 118 names `path-syntax.test.ts`. The report cannot establish whether these
are kills or timeouts. Timeout ids 39, 95 and 116 exhausted the instrumentation
hit limit after removing loop bodies. Raw reasons and logs are retained.
This completed run is not a second failed group attempt; errors remain a stated
limitation, not an accepted mutation threshold. Follow-up runner investigation
must preserve both suites and static mutants.

## Manual classes and examples

| Module      | Equivalent | Untested branch/input partition | Snapshot/exact value | Missing oracle | Unread message | Total |
| ----------- | ---------: | ------------------------------: | -------------------: | -------------: | -------------: | ----: |
| Path parser |          0 |                               8 |                    0 |              0 |              0 |     8 |

Every survivor was reviewed against its exact replacement, test witnesses,
assertions and original/mutant probes. Classes explain the missing distinction,
not the mutator kind. Static `coveredBy` lists are not a complete execution census.
The direct grammar tests and the prior [decision trace](mcdc-path.md) support
these input-gap findings:

- Mutant 74 removes the non-moveto guard in `implicit()`. Existing exact-array
  assertions check repeated M/m arguments but no repeated H/h/etc arguments.
  `M0 0 h3 3` should retain both h commands; the second becomes L. This matches
  the missing non-moveto independence pair in the earlier MC/DC audit.
- Regex mutants 8 and 13 expose missing token partitions: `.25` needs multiple
  digits after a leading dot; `1e-2` and `1E+2` need exponent signs. The direct
  `.5` and `-1e1` examples cannot distinguish those replacements.
- Mutant 36 removes whitespace consumption after a comma. Existing compact
  commas pass, but `M0, 0` requires that scan. Mutants 46 and 48 permit a
  separator before the first argument and accept the invalid `M,0 0`.
- Mutants 122 and 123 scan a separator after zero-arity Z/z. `M0 0 Z,` remains
  rejected, but reports a trailing comma instead of an unexpected comma.
  They are input gaps because the distinguishing Z-comma path has no test
  witness, rather than executed message literals whose contents go unread.
  Generic rejection properties alone would not distinguish these two.

No snapshot-class case or production bug was found. Exact command/argument
arrays remain useful oracles. A later test proposal can combine fast-check
explicit/implicit-command equivalence with numeric-token and separator partitions,
and include the missing MC/DC pair; no tests are rewritten in this task.

## Probes, provenance and reproduction

All **103 original expectations** pass. Valid cases have explicit command/number
arrays; invalid cases must throw. Full error text is retained for mutant comparison,
without claiming every diagnostic spelling is public API. All eight mutants differ
in **60 observations out of 824 comparisons**. The six runner errors and three
instrumentation timeouts are excluded from the in-memory replay because altered
loop progress can fail to terminate; their Stryker statuses are preserved.
An initial probe set lacked multi-digit leading-dot decimals and Z-comma inputs;
these were added after inspecting the exact replacements. All original outcomes
are checked again after mutant execution.

Raw report, ignored config, environment, timing, 221 source/test hashes, baseline,
manual per-survivor reasons, execution witnesses, probes and validation logs stay
in `.cache/test-strength/checker-path/`. Before/after measures retain all nine
previous slice recounts. Save the three scripts below there under their indicated
names. With locked dependencies installed, reproduce from the repository root:

```sh
mkdir -p .cache/test-strength/checker-path
python3 - <<'PYBASE'
import hashlib, json, pathlib, subprocess
root = pathlib.Path('.cache/test-strength/checker-path')
files = [pathlib.Path('src/layout/stages/path-syntax.ts')]
files += sorted(pathlib.Path('test/unit').rglob('*.test.ts'))
baseline = {'sourceRevision': subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip(),
            'sourceTestHashes': {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}}
(root / 'baseline.json').write_text(json.dumps(baseline, indent=2) + '\n')
config = json.loads(pathlib.Path('stryker.config.json').read_text())
config.update(mutate=['src/layout/stages/path-syntax.ts'],
              reporters=['clear-text', 'json'], concurrency=4, timeoutMS=20000,
              coverageAnalysis='perTest', jsonReporter={'fileName': str(root / 'mutation.json')})
(root / 'stryker.config.json').write_text(json.dumps(config, indent=2) + '\n')
PYBASE
/usr/bin/time -p -o .cache/test-strength/checker-path/time.txt \
  npx stryker run .cache/test-strength/checker-path/stryker.config.json \
  > .cache/test-strength/checker-path/run.log 2>&1
python3 .cache/test-strength/checker-path/summarize.py
python3 .cache/test-strength/checker-path/review.py
python3 .cache/test-strength/checker-path/summarize.py
node .cache/test-strength/checker-path/probes.mjs
```

The review script records this run's hand-written reasons; it does not classify
new runs automatically. Its ids must be reviewed again if source or mutants change.
The summary checks source equality and all source/test hashes and saves witnesses.

Save as `summarize.py`:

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

Save as `review.py`:

```python
"""Record this run's manually reviewed reasons; ids apply only to this report."""
import json
import pathlib
root = pathlib.Path(__file__).parent
reasons = {
    '74': 'No existing repeated argument group after a non-moveto command; repeated H/h becomes L instead of H/h.',
    '13': 'Exponent signs are not exercised: 1e-2 and 1E+2 no longer parse as one number.',
    '8': 'The leading-dot decimal branch lacks more than one fractional digit; .25 is split/rejected.',
    '36': 'Existing comma-separated arguments have no space after comma; M0, 0 requires the removed whitespace scan.',
    '46': 'No leading comma before the first command argument; the mutant accepts invalid M,0 0.',
    '48': 'No leading comma before the first command argument; k >= 0 accepts invalid M,0 0.',
    '122': 'Zero-arity commands followed by commas are absent; Z, changes unexpected-comma rejection to trailing-comma rejection.',
    '123': 'Zero-arity commands followed by commas are absent; Z, changes unexpected-comma rejection to trailing-comma rejection.',
}
review = json.loads((root / 'review-candidates.json').read_text())
assert {m['id'] for m in review} == set(reasons)
for m in review:
    m.update(classification='untested branch', reason=reasons[m['id']])
(root / 'survivors.json').write_text(json.dumps(review, indent=2)+'\n')
```

Save as `probes.mjs`:

```javascript
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import assert from "node:assert/strict";
const root = path.dirname(new URL(import.meta.url).pathname);
const report = JSON.parse(
  fs.readFileSync(path.join(root, process.env.PATH_REPORT ?? "mutation.json")),
);
const data = report.files["src/layout/stages/path-syntax.ts"];
async function load(m) {
  let s = data.source;
  const offset = (p) =>
    s
      .split("\n")
      .slice(0, p.line - 1)
      .reduce((n, l) => n + l.length + 1, 0) +
    p.column -
    1;
  if (m)
    s =
      s.slice(0, offset(m.location.start)) +
      m.replacement +
      s.slice(offset(m.location.end));
  const js = ts.transpileModule(s, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2023,
    },
  }).outputText;
  return (
    await import(
      "data:text/javascript;base64," + Buffer.from(js).toString("base64")
    )
  ).parsePath;
}
const cases = [];
const seg = (command, values) => ({ command, values });
const move = seg("M", [0, 0]);
function valid(name, input, expected) {
  cases.push({
    name,
    input,
    expected: { outcome: "returned", value: expected },
  });
}
function invalid(name, input) {
  cases.push({ name, input, expected: { outcome: "threw" } });
}
for (const command of ["m", "l", "h", "v", "c", "s", "q", "t", "a", "z"]) {
  const args = {
    m: [1, 2],
    l: [1, 2],
    h: [3],
    v: [4],
    c: [1, 2, 3, 4, 5, 6],
    s: [1, 2, 3, 4],
    q: [1, 2, 3, 4],
    t: [1, 2],
    a: [10, 20, 30, 0, 1, 40, 50],
    z: [],
  }[command];
  for (const cmd of [command, command.toUpperCase()]) {
    valid(`command ${cmd}`, `M0 0 ${cmd}${args.join(" ")}`, [
      move,
      seg(cmd, args),
    ]);
    if (!args.length) continue;
    const implicit = command === "m" ? (cmd === "m" ? "l" : "L") : cmd;
    valid(`repeat ${cmd}`, `M0 0 ${cmd}${args.join(" ")} ${args.join(" ")}`, [
      move,
      seg(cmd, args),
      seg(implicit, args),
    ]);
    valid(`comma ${cmd}`, `M0 0 ${cmd}${args.join(",")} , ${args.join(",")}`, [
      move,
      seg(cmd, args),
      seg(implicit, args),
    ]);
  }
}
for (const token of [
  "0",
  "1",
  "12",
  "123",
  "+1",
  "-1",
  "1.",
  "1.2",
  ".2",
  "+.2",
  "-.2",
  "1e2",
  "1E+2",
  "1e-2",
  "1.2e3",
  ".2E-2",
  ".25",
  "+.25",
  "-.25",
  "1e12",
]) {
  valid(`number ${token}`, `M${token} ${token}`, [
    seg("M", [Number(token), Number(token)]),
  ]);
}
for (const ws of [" ", "\t", "\r", "\n", "\f", " \t\r\n\f"])
  valid(
    `whitespace ${JSON.stringify(ws)}`,
    `${ws}M${ws}1${ws}2${ws}L${ws}3${ws}4${ws}`,
    [seg("M", [1, 2]), seg("L", [3, 4])],
  );
for (const a of [0, 1])
  for (const b of [0, 1])
    valid(`compact flags ${a}${b}`, `M0 0 A10 20 30 ${a}${b}40 50`, [
      move,
      seg("A", [10, 20, 30, a, b, 40, 50]),
    ]);
for (const input of [
  "",
  " ",
  "L1 2",
  "Z",
  "M",
  "M0",
  "M,0 0",
  "M0 0,",
  "M0 0 L1 2,",
  "M0 0 L1,,2",
  "M0 0 X1 2",
  "M0 0 Z,",
  "M0 0 Z, M1 2",
  "M0 0 Z1 2",
  "M0 0 L1@2",
  "M0 0 A10 20 30 2 0 40 50",
  "M0 0 A10 20 30 0 2 40 50",
])
  invalid(`invalid ${input}`, input);
function observe(fn, input) {
  try {
    return { outcome: "returned", value: fn(input) };
  } catch (e) {
    return { outcome: "threw", name: e.name, message: e.message };
  }
}
const original = await load();
for (const c of cases) {
  const observed = observe(original, c.input);
  if (c.expected.outcome === "threw")
    assert.equal(observed.outcome, "threw", c.name);
  else assert.deepEqual(observed, c.expected, c.name);
  c.original = observed;
}
const results = [];
for (const m of data.mutants.filter((m) =>
  ["Survived", "NoCoverage"].includes(m.status),
)) {
  const fn = await load(m);
  const observations = cases.map((c) => ({
    name: c.name,
    original: c.original,
    mutant: observe(fn, c.input),
  }));
  const distinctions = observations
    .filter((o) => JSON.stringify(o.original) !== JSON.stringify(o.mutant))
    .map((o) => o.name);
  assert.ok(distinctions.length > 0, m.id);
  results.push({ id: m.id, distinctions, observations });
}
for (const c of cases)
  assert.deepEqual(observe(original, c.input), c.original, c.name);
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
src/layout/stages/path-syntax.ts --run` passed 813 fast tests in 79 files
(8.59 seconds). Report-extracted replay reproduces counts, classes, all 221
hashes, execution witnesses and every probe observation. Formatting, evidence
links, line limits and diff checks pass. Full verify is not due in iteration 5;
iteration 3 passed it. No affected sketch scorer, drawing changes, pictures or
browser tests. Relation mutations, cheaper modes, controlled interactions,
survivor assertion sampling and the final author recommendation remain pending.
