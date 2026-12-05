# Cost of mutation testing

Measured on 5 December 2026. This compares cheaper modes on the complete
schema-reference, colour-check and URL-policy group. It changes no production
code, tests, weekly configuration or thresholds.

## Method

Before this experiment, all four mutation groups had fresh measurements and
396 undetected mutants had manual reviews. No cost mode had been measured.
The previous group baseline was 251 mutants: 229 killed, 22 survived, no
timeouts or uncovered replacements. All three source hashes still match it.

The experiment copies tracked files and the current build into a disposable
folder under `/tmp`, links the installed dependencies, then runs four modes
sequentially. All use both suites (`vitest.all.config.ts`), per-test coverage,
four workers, a 20,000 ms extra timeout allowance and static mutants included.
No other test or build command runs during the comparison. Times include
startup and the initial test run. These are single runs, not timing estimates
with confidence intervals; filesystem warming and run order can affect them.

The changed-files mode uses the intersection of the group and
`git diff --name-only main -- <group files>`. The only matching file is
`src/render/url.ts`, new against the local `main` reference. This is a
file-level comparison, not a claim about changed-line selection or all files
in the branch. Source revision: `120719437b4b53cac82dc6fd666d0ed19ced57b2`; local main:
`28bfca0da4870771f9b25bd88e61ba6e7d11b49c`. Refreshing that reference can
change the selected files; this selection is not a forecast for future PRs.

The first full run seeds an incremental report. The second incremental run
renames the local URL variable `text` to `normalized` at its declaration and
use, inside the temporary copy. This preserves behavior while testing reuse
after a real source edit. It does not estimate the cost of changing a shared
helper, adding tests or changing behavior. No edits are made to repository
source files, and no incremental cache is used by the two other modes.

## Results

Environment: Node 24.12.0, Linux, 22 logical CPUs reported, Stryker 10.1.1.
The fresh full rerun reproduces every prior mutant outcome, not just totals.

| Mode                         | Seconds | Active | Killed | Survived | Ignored | Reused |
| ---------------------------- | ------: | -----: | -----: | -------: | ------: | -----: |
| Full group, incremental seed | 1049.43 |    251 |    229 |       22 |       0 |      0 |
| Changed files only           |   23.23 |     27 |     24 |        3 |       0 |      0 |
| Without StringLiteral        |  835.19 |    188 |    176 |       12 |      94 |      0 |
| Incremental after rename     |  122.73 |    251 |    229 |       22 |       0 |    247 |

There were no timeouts, uncovered mutants or runner errors in any mode.
Active counts include reused outcomes; the incremental row is **not** 251
fresh executions. Four results were not reused. Its initial pass still ran
877 tests in 112 seconds; cache reuse does not remove this startup cost here.
The other initial passes ran 877 tests in 114 seconds (full), 74 in 7 seconds
(changed files) and 877 in 113 seconds (without strings).

The incremental log reports twelve added test identities across five files.
The stored test sources are identical: property-test names include changing
random seeds. The report preserves this observed churn rather than claiming
that the variable rename was the only input to reuse selection.

String exclusion saves 214.24 seconds (20.4%) in this run. It ignores all 94
original string mutants, including ten survivors, and enables 31 additional
CallExpression mutants, **all killed**. Stryker's call-deletion filter only
retains a call deletion when no other active mutation exists in that
expression; excluding sibling strings can therefore add call deletions.
The raw catalog has 282 records: 188 active plus 94 ignored. Every retained
non-string replacement has its original outcome; no new undetected mutant
needs classification. The four-group baseline remains 396 reviewed mutants.

| Module without strings | Killed | Survived | Ignored | Extra call deletions, all killed |
| ---------------------- | -----: | -------: | ------: | -------------------------------: |
| Colour check           |     17 |        2 |       2 |                                1 |
| URL policy             |     16 |        3 |       8 |                                0 |
| Schema references      |    143 |        7 |      84 |                               30 |

The ten removed survivors already have [individual manual reviews](mutation.md):
six unread messages and four untested input partitions; none is equivalent,
a snapshot case or a missing-oracle case. Message examples are the strict
colour error and the reference-error newline separator. Behavior-changing
examples are the empty stored duplicate-node path in align/relation hints
and empty `align`/`equalSpacing` dispatch strings. Excluding StringLiteral
therefore hides four validation gaps as well as six unread messages.

Recounting compares replacements, locations and original text rather than
run-local mutant IDs. The incremental comparison normalizes only the documented
variable rename. Source hashes, all outcome inventories, additional calls,
removed survivors and stored test-source equality are checked by the script
below. Timed runs were performed once; recounting is repeatable without rerunning
the expensive measurements.

## Recommendation and limits

Use changed-file mutation runs with incremental reuse as **report-only**
feedback on pull requests, retaining string mutations. The 23-second changed-file
run demonstrates a useful bounded option here, but it omits both unchanged
modules and 19 of the 22 baseline survivors. No new per-PR blocking threshold
is justified by this experiment.

Treat string exclusion as an optional fast pass with an explicit scope label,
not a replacement for the complete run: it saves 214.24 seconds (20.4%) here
while excluding four validation weaknesses as well as six unread messages.

Keep a complete run, with strings and static mutants, weekly or on demand on
the author's laptop and before a release. Moving the existing weekly CI job
or adding any automation is an author decision for a follow-up; this report
changes neither. Refresh incremental caches with periodic full runs rather
than treating reused outcomes as an independent rerun of every mutant.

Follow-up: add an opt-in changed-file/incremental local command, publishing
selected files, base revision, reused versus executed counts and scope limits.
A command that computes changed ranges or cache invalidation needs fast-check
properties and MC/DC pairs for compound decisions. This experiment does not
establish a universal run-time budget or safety under shared-helper changes.

## Reproduction

Run from the repository root with the locked dependencies installed and the
historical raw group report available. Build before the timed experiment.
The script writes configurations, logs, JSON reports, wall times, source
hashes, the incremental seed and the exact temporary edit under
`.cache/test-strength/mutation-cost/`. It leaves the disposable copy available
for inspection; it does not modify git state.

```sh
npm run build
mkdir -p .cache/test-strength/mutation-cost
python3 .cache/test-strength/mutation-cost/run.py
```

Save this complete script as `.cache/test-strength/mutation-cost/run.py`:

```python
"""Cost comparison; all experimental source edits stay in a disposable copy."""
import collections
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import time

ROOT = Path.cwd()
OUT = ROOT / '.cache/test-strength/mutation-cost'
GROUP = ['src/schema/references.ts', 'src/color/check.ts', 'src/render/url.ts']
def git(*args):
    return subprocess.check_output(['git', *args], text=True).strip()
def save(name, data):
    (OUT / name).write_text(json.dumps(data, indent=2) + '\n')
def outcomes(report):
    return {p: dict(collections.Counter(m['status'] for m in f['mutants']))
            for p, f in report['files'].items()}

OUT.mkdir(parents=True, exist_ok=True)
changed = git('diff', '--name-only', 'main', '--', *GROUP).splitlines()
old = json.loads((ROOT / '.cache/test-strength/schema-colour-url/mutation.json').read_text())
for p, f in old['files'].items():
    assert (ROOT / p).read_text() == f['source'], p
save('before.json', {'measured_cost_modes': 0, 'fresh_mutation_groups': 4,
     'reviewed_undetected': 396, 'group_counts': outcomes(old),
     'diff_base': git('rev-parse', 'main'), 'head': git('rev-parse', 'HEAD'),
     'changed_group_files': changed,
     'source_hashes': {p: hashlib.sha256((ROOT / p).read_bytes()).hexdigest() for p in GROUP}})
work = Path(tempfile.mkdtemp(prefix='concept-map-209-cost-', dir='/tmp'))
save('environment.json', {'copy': str(work), 'node': subprocess.check_output(['node', '--version'], text=True).strip(),
     'cpu_count': os.cpu_count(), 'method': 'sequential runs; four workers; perTest; both suites; static included'})
for name in git('ls-files').splitlines():
    src = ROOT / name
    if src.is_file() and not name.startswith('.loop/'):
        dst = work / name
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)
shutil.copytree(ROOT / 'dist', work / 'dist', dirs_exist_ok=True)
(work / 'node_modules').symlink_to(ROOT / 'node_modules', target_is_directory=True)
base = json.loads((ROOT / 'stryker.config.json').read_text())
base.update(mutate=GROUP, reporters=['clear-text', 'json'], concurrency=4,
            coverageAnalysis='perTest', timeoutMS=20000,
            incrementalFile=str(work / 'incremental.json'))
results = []
def run(name, **options):
    config = dict(base, **options, jsonReporter={'fileName': str(OUT / (name + '.json'))})
    (work / 'cost.config.json').write_text(json.dumps(config, indent=2) + '\n')
    save(name + '-config.json', config)
    start = time.monotonic()
    with (OUT / (name + '.log')).open('w') as log:
        result = subprocess.run(['npx', '--no-install', 'stryker', 'run', 'cost.config.json'], cwd=work, stdout=log, stderr=subprocess.STDOUT)
    elapsed = time.monotonic() - start
    assert result.returncode == 0, (name, result.returncode)
    report = json.loads((OUT / (name + '.json')).read_text())
    row = {'mode': name, 'seconds': round(elapsed, 2), 'counts': outcomes(report)}
    results.append(row)
    save('results.json', results)
    print(json.dumps(row), flush=True)
    return report

baseline = run('full-seed', incremental=True)
shutil.copy2(work / 'incremental.json', OUT / 'incremental-seed.json')
run('diff-only', mutate=changed, incremental=False)
run('without-strings', mutator={'excludedMutations': ['StringLiteral']}, incremental=False)
p = work / 'src/render/url.ts'
original = p.read_text()
renamed = original.replace('const text = url', 'const normalized = url').replace('.exec(text)', '.exec(normalized)')
assert renamed != original
p.write_text(renamed)
save('edit.json', {'file': 'src/render/url.ts', 'before': original, 'after': renamed,
                  'reason': 'behavior-preserving local-variable rename in temporary copy only'})
run('incremental-edit', incremental=True)
shutil.copy2(work / 'incremental.json', OUT / 'incremental-after.json')
# Explicit current-state confirmation; the repository was never edited.
assert all(hashlib.sha256((ROOT / p).read_bytes()).hexdigest() == digest
           for p, digest in json.loads((OUT / 'before.json').read_text())['source_hashes'].items())
print('All four modes complete; repository sources unchanged.', flush=True)
```

Recount the cached reports with:

```sh
python3 .cache/test-strength/mutation-cost/recount.py
```

Save this script as `.cache/test-strength/mutation-cost/recount.py`:

```python
"""Recount raw reports and compare outcomes by replacement, not mutant ids."""
import collections
import hashlib
import json
from pathlib import Path

root = Path.cwd()
out = root / '.cache/test-strength/mutation-cost'
def read(name):
    return json.loads((out / name).read_text())
def segment(source, location):
    lines = source.splitlines(keepends=True)
    def offset(p):
        return sum(map(len, lines[:p['line']-1])) + p['column'] - 1
    return source[offset(location['start']):offset(location['end'])]
def key(file, source, mutant):
    def normalize(text):
        return text.replace('normalized', 'text')
    return (file, mutant['location']['start']['line'], mutant['mutatorName'],
            normalize(segment(source, mutant['location'])), normalize(mutant.get('replacement', '')))
def inventory(report, include=lambda m: True):
    return collections.Counter((key(p, f['source'], m), m['status'])
        for p, f in report['files'].items() for m in f['mutants'] if include(m))
def counts(report):
    return dict(collections.Counter(m['status'] for f in report['files'].values() for m in f['mutants']))

before = read('before.json')
for p, digest in before['source_hashes'].items():
    assert hashlib.sha256((root / p).read_bytes()).hexdigest() == digest, p
full = read('full-seed.json')
old = json.loads((root / '.cache/test-strength/schema-colour-url/mutation.json').read_text())
assert inventory(full) == inventory(old), 'fresh baseline differs from prior outcomes'
for p, f in full['files'].items():
    assert f['source'] == (root / p).read_text(), p
assert inventory(read('diff-only.json')) == inventory({'files': {p: f for p, f in full['files'].items() if p in before['changed_group_files']}})
no_strings = read('without-strings.json')
# Excluded mutators can be retained in Stryker JSON as Ignored records.
retained = inventory(full, lambda m: m['mutatorName'] != 'StringLiteral')
active = inventory(no_strings, lambda m: m['status'] != 'Ignored')
assert not retained - active, 'an existing non-string outcome changed or disappeared'
added = active - retained
assert all(k[0][2] == 'CallExpression' for k in added), added
new_mutants = [dict(file=p, **m) for p, f in no_strings['files'].items()
               for m in f['mutants'] if m['status'] != 'Ignored' and
               (key(p, f['source'], m), m['status']) in added]
(out / 'additional-calls.json').write_text(json.dumps(new_mutants, indent=2) + '\n')
assert all(m['mutatorName'] == 'StringLiteral' for f in no_strings['files'].values() for m in f['mutants'] if m['status'] == 'Ignored')
assert inventory(read('incremental-edit.json')) == inventory(full), 'incremental outcomes changed'
seed, after = read('incremental-seed.json'), read('incremental-after.json')
assert seed['testFiles'].keys() == after['testFiles'].keys()
assert all(f['source'] == after['testFiles'][p]['source'] for p, f in seed['testFiles'].items())
assert all(m['status'] == 'Killed' for m in new_mutants)
edit = read('edit.json')
assert read('incremental-edit.json')['files'][edit['file']]['source'] == edit['after']
review = json.loads((root / '.cache/test-strength/schema-colour-url/survivors.json').read_text())
old_mutants = {(p, m['id']): m for p, f in old['files'].items() for m in f['mutants']}
removed = [r for r in review if old_mutants[r['file'], r['id']]['mutatorName'] == 'StringLiteral']
summary = {'modes_measured': 3, 'runs': read('results.json'),
           'additional_call_mutants': len(new_mutants),
           'additional_call_outcomes': dict(collections.Counter(m['status'] for m in new_mutants)),
           'removed_string_survivors': len(removed),
           'removed_survivor_classes': dict(collections.Counter(r['classification'] for r in removed)),
           'removed_survivor_list': removed, 'checks': 'all source hashes and normalized outcome inventories match'}
(out / 'recount.json').write_text(json.dumps(summary, indent=2) + '\n')
print(json.dumps({k: v for k, v in summary.items() if k != 'removed_survivor_list'}, indent=2))
```

## Validation

All 723 related fast tests in 64 files passed (7.74 seconds).
`UNIT_TEST_BUDGET_SECONDS=60 npm run verify` passed, including type checking,
lint, 1,733 fast tests (13.9 seconds against the 60-second budget), build,
schema/API/contracts, size, package and demo checks. The report-extracted
recount reproduces all results exactly; both embedded scripts match the raw
scripts. Evidence links, the 500-line limit, formatting and diff checks pass.
No production or test file, threshold, drawing or weekly configuration changed.
No sketch scorer, screenshot or browser test was needed or run.
