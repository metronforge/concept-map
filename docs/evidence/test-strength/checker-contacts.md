# Hard-defect and contact mutation baseline

Fresh partial checker rerun on 5 December 2026. This adds two modules to the
three previously measured checker modules. It leaves production code, tests,
checker thresholds and weekly mutation settings unchanged.

## Run and results

Measured source revision: `3fb541aeabbebfe57cd6a537ee6090ac1c357547`.
Stryker used both suites (`vitest.all.config.ts`), per-test coverage, four workers
and a 20,000 ms timeout allowance. Static mutants were enabled, but neither
module generated any. The initial run passed 985 tests in 137 seconds.
External wall time was **440.33 seconds (7 min 20.33 s)**; Stryker reported
7 min 18 s internally. Node was 24.12.0 on Linux, with 22 logical CPUs available.
Typecheck, lint and related tests overlapped the run; this is an observed cost,
not an isolated performance comparison.

| Module                            | Mutants | Killed | Timed out | Survived | No coverage | Score |
| --------------------------------- | ------: | -----: | --------: | -------: | ----------: | ----: |
| `src/layout/stages/contacts.ts`   |      57 |     57 |         0 |        0 |           0 |  100% |
| `src/layout/stages/hard-check.ts` |      27 |     27 |         0 |        0 |           0 |  100% |
| Total                             |      84 |     84 |         0 |        0 |           0 |  100% |

Score is `(killed + timed out) / mutants`. No mutants were ignored or had
compile errors. Fresh checker coverage increases from three modules to five;
the complete-group count stays two of four. Reviewed undetected mutants remain
86 (78 survivors and eight without coverage across earlier fresh reports).
The historical run recorded 57/57 and 24/24 killed respectively; the hard checker
now includes arrow-route defects and has 27 mutants. Those old numbers are not
used as this baseline.

## Survivor classes and killing-test witnesses

| Module     | Equivalent | Untested branch | Snapshot/exact value | Missing oracle | Unread message | Total |
| ---------- | ---------: | --------------: | -------------------: | -------------: | -------------: | ----: |
| Contacts   |          0 |               0 |                    0 |              0 |              0 |     0 |
| Hard check |          0 |               0 |                    0 |              0 |              0 |     0 |

There are no survivors to classify or illustrate. The raw candidate and manual
lists are both empty; no new production bug was found through classification.
All 84 kills have test ids in the report. The first killing-test attribution
in this run is:

| Test file                                     | Mutants |
| --------------------------------------------- | ------: |
| `test/unit/report/check.test.ts`              |      49 |
| `test/unit/layout/sketch-route.slow.test.ts`  |      13 |
| `test/unit/layout/select-sketch.slow.test.ts` |      10 |
| `test/unit/layout/same-rank.test.ts`          |       7 |
| `test/unit/layout/sketch-measures.test.ts`    |       5 |

Thus 23/84 first killing witnesses come from slow files. This supports keeping
both suites available for mutation research; it does **not** prove the fast
suite would miss those mutants. Test execution order and first attribution
can vary, and no fast-only mutation comparison was run. The replay script
retains each mutant's exact killing-test names for inspection.

## What the tests establish, and their limits

`test/unit/report/check.test.ts` has explicit expectations for a clean drawing,
a label beside/near/over a line, step/step and step/box contacts, line/box
contacts and a crossing. These assertions give independent small-case
expectations. Its book-map and engine-example assertions also compare entire
reports to recorded evidence. No evidence was regenerated for this run.

`test/unit/report/hard-check.test.ts` compares book hard reports to full reports
with descriptive metrics removed. Both paths call `hardReport`, so that parity
check alone cannot prove a correct defect count. Separate tests check rejected
lane containment, line/box contacts and custom measurement/tolerance handling.
The arrow-route tests also assert `hard === routes.length` on drawings arranged
to isolate route defects. The broader scaling property checks consistency under
scaling; it does not independently decide whether a contact should exist.

All generated replacements being killed establishes resistance to this finite
mutant set, not a complete geometric oracle or compound-condition MC/DC.
This slice supplies no survivor-based reason to rewrite a test or add a
threshold. Other checker modules, relation mutations, cheaper mutation modes
and controlled hint interactions remain necessary before the final recommendation.

## Reproduction and raw files

From the repository root, with locked dependencies installed:

```sh
npm run build
mkdir -p .cache/test-strength/checker-contacts
python3 - <<'PYBASE'
import hashlib, json, pathlib, subprocess
root = pathlib.Path('.cache/test-strength/checker-contacts')
files = [pathlib.Path('src/layout/stages/' + name + '.ts')
         for name in ['hard-check', 'contacts']]
files += sorted(pathlib.Path('test/unit').rglob('*.test.ts'))
baseline = {'sourceRevision': subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip(),
            'sourceTestHashes': {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}}
(root / 'baseline.json').write_text(json.dumps(baseline, indent=2) + '\n')
PYBASE
/usr/bin/time -p -o .cache/test-strength/checker-contacts/time.txt \
  npx stryker run --mutate 'src/layout/stages/{contacts,hard-check}.ts' \
  --reporters clear-text,json --coverageAnalysis perTest \
  --concurrency 4 --timeoutMS 20000 \
  > .cache/test-strength/checker-contacts/run.log 2>&1
cp reports/mutation/mutation.json .cache/test-strength/checker-contacts/mutation.json
python3 .cache/test-strength/checker-contacts/summarize.py
```

The actual run used an ignored configuration copy with identical options and
`jsonReporter.fileName` directed to the cache report. The command above copies
from the standard report path. Both inherit the unchanged weekly configuration's
`vitest.all.config.ts`; neither excludes static mutants. The new module list
has no effect on weekly mutation settings.

Save the complete script below as
`.cache/test-strength/checker-contacts/summarize.py` before running it. An empty
`survivors.json` (`[]`) records the absence of review candidates in this run;
remove it if a later run produces candidates, and classify those manually.
The attribution assertions deliberately fail if the complete-kill result no
longer holds. Raw report, timing, config, 222 source/test hashes, candidate/manual
lists, counts, classes, killing-test witnesses, attribution and validation logs
stay in that cache folder. Recounting validates exact source equality and all
hashes. Earlier baseline recounts remain unchanged.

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

# Killing-test attribution is a record of this run, not a fast/slow ablation.
tests = {t['id']: {'file': filename, 'name': t['name']}
         for filename, data in report['testFiles'].items() for t in data['tests']}
witnesses = []
for filename, data in report['files'].items():
    for m in data['mutants']:
        assert m['status'] == 'Killed' and m.get('killedBy'), m['id']
        witnesses.append({'file': filename, 'id': m['id'],
                          'line': m['location']['start']['line'],
                          'mutator': m['mutatorName'],
                          'tests': [tests[i] for i in m['killedBy']]})
first = collections.Counter(w['tests'][0]['file'] for w in witnesses)
summary = {'mutants': len(witnesses),
           'static': sum(m.get('static', False) for d in report['files'].values()
                         for m in d['mutants']),
           'firstKillingTestFiles': dict(sorted(first.items())),
           'firstKilledBySlow': sum(n for f, n in first.items() if '.slow.test.ts' in f)}
(root / 'killing-witnesses.json').write_text(json.dumps(witnesses, indent=2)+'\n')
(root / 'attribution.json').write_text(json.dumps(summary, indent=2)+'\n')
print(json.dumps(summary, indent=2))
```

## Validation

`npm run build`, `npm run typecheck` and `npm run lint` passed.
`npx vitest related src/layout/stages/hard-check.ts src/layout/stages/contacts.ts --run`
passed 801 fast tests in 77 files (7.58 seconds). The report-extracted summary
reproduces counts, empty candidate/classes lists, all 222 source/test hashes and
all 84 killing-test witnesses. Formatting, evidence links, line limits and diff
checks passed. Full verification is not due in iteration 14; iteration 12
passed it. No production/test changes, drawing changes, affected sketch scorer
or browser tests.
