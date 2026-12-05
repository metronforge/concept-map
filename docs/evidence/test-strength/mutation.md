# Mutation baseline after the validation changes

Measured on 4 December 2026 at source commit
`6c92d4413b82b7a26cf99eca7e18e3558ee9469d`. This is one of four requested
groups: schema references, colour checks and URL policy. Checker and relation
groups still need fresh runs; [composition and selection](composition.md)
have since been measured separately.

## Run and results

Both fast and slow unit suites ran through `vitest.all.config.ts`. Stryker
used per-test coverage, two workers and a 20,000 ms timeout allowance.
Static mutants were included: 100 of 251 generated mutants were marked
static during planning. None was ignored. The weekly configuration and its
thresholds were unchanged.

Environment: Node 24.12.0, Intel Core Ultra 9 185H, 22 logical processors
available to Node. Wall time was **1,354.10 seconds (22 min 34 s)**; Stryker
reported 22 min 32 s internally. The initial run passed, reporting 877 tests
in 116 seconds. These are instrumented mutation-run figures, not a fresh
measurement of the fast suite's 60-second budget.

| Module                     | Mutants | Killed | Timed out | Survived | No coverage |  Score |
| -------------------------- | ------: | -----: | --------: | -------: | ----------: | -----: |
| `src/schema/references.ts` |     204 |    188 |         0 |       16 |           0 | 92.16% |
| `src/color/check.ts`       |      20 |     17 |         0 |        3 |           0 | 85.00% |
| `src/render/url.ts`        |      27 |     24 |         0 |        3 |           0 | 88.89% |
| Total                      |     251 |    229 |         0 |       22 |           0 | 91.24% |

Score is `(killed + timed out) / mutants`. There were no compile errors or
ignored mutants. The earlier report had the same 16 reference survivors,
but 187 killed and one timeout; colour counts are unchanged. It did not
measure URL policy and used `--ignoreStatic`, so its combined score is not
directly comparable to this run.

## Manual survivor review

Every survivor was read against its exact replacement, source context and
covering tests. Classes describe why tests missed the change, not the
mutator's name. Counts are mutants, not distinct missing tests; several
mutants expose the same missing input partition.

| Module       | Equivalent | Untested branch | Snapshot/exact value | Missing oracle | Unread message | Total |
| ------------ | ---------: | --------------: | -------------------: | -------------: | -------------: | ----: |
| References   |          1 |              10 |                    0 |              0 |              5 |    16 |
| Colour check |          0 |               1 |                    0 |              1 |              1 |     3 |
| URL policy   |          1 |               2 |                    0 |              0 |              0 |     3 |
| Total        |          2 |              13 |                    0 |              1 |              6 |    22 |

“Untested branch” includes a missing input partition of an executed decision;
it does not mean Stryker reported no coverage. “Missing oracle” means tests
execute the changed output but do not check its general contract. No survivor
in this group was explained by an exact-value assertion replacing a property.
That finding does not complete the repository-wide snapshot audit.

Representative equivalent mutants (both cases):

- URL policy, line 16, mutant 32: strip one trailing control instead of the
  entire trailing run. The anchored scheme test only observes the prefix;
  trailing controls cannot change that prefix. Rendering uses the original URL.
- References, line 155, mutant 231: omit the guard excluding `free` hints
  from required-side bookkeeping. On schema-valid inputs, the extra writes
  use an undefined end and side. They cannot conflict with `from`/`to` side
  keys or produce a disagreement between free hints.

Representative untested branches:

- References, lines 101 and 104, mutants 144 and 151: replace a field path
  with an empty string. This also stores a falsy value in the duplicate-node
  map, disabling duplicate detection. These are **not** message-only mutants.
  Probes accept repeated align nodes or a relation to itself only after mutation.
- Colour check, line 21, mutant 12: replace `some(hard)` with `every(hard)`.
  The strict test covers hard-only and advice-only lists. A clean theme would
  wrongly throw, and a mixed hard/advice theme would wrongly return.
- URL policy, line 16, mutants 28 and 31: remove a trim anchor and thereby
  strip internal spaces. `java script:alert(1)` is a relative URL under the
  original policy, but the mutants turn it into a refused scheme. Current
  URL tests cover internal tabs/newlines, not this space partition.

Representative unread messages:

- Colour check, line 22, mutant 20: remove the strict error message. The test
  checks the error class and attached report, not its message.
- References, line 110, mutant 160: clear the final `between` field path.
  Rejection remains intact; no later tuple uses that stored path for duplicate
  detection. This differs from the earlier path mutations above.
- References, line 197, mutant 288: remove newlines between collected errors.
  Tests read individual message substrings, not their separator.

The single missing-oracle survivor is colour check, line 16, mutant 4. It
prepends a string to `metrics.contrasts`. All 23 covering tests pass, although
the public metric list now contains a value of the wrong shape. Selected
metric lookups and the attached-report comparison do not check every entry.
There is only one survivor in this class here; no extra examples are inferred.

## What the probes establish

An ignored script replays mutants in memory after TypeScript transpilation;
it never edits production files or adds tests. Ten reference-mutant probes
show changed acceptance for unknown align/equal-spacing nodes, an unknown
relation subject, a missing second `between` endpoint, repeated nodes and
two agreeing required sides. Two URL probes and three colour probes show
the distinctions described above. The original code handles these probes
as intended; this review found test gaps, not a production bug.

The strongest repeated pattern in this group is **missing negative input
partitions**: unknown nodes in align, relation-subject, between-second-endpoint
and equal-spacing positions all survive. A follow-up should generate invalid
references in every node position and repeated nodes within each relation
kind, checking rejection before measurement or engine invocation. It should
also check acceptance of repeated agreeing required sides. Use fast-check
properties and MC/DC pairs for the compound dispatch conditions, as the
author requires. This is a candidate recommendation supported by this
group, not a final threshold or a test rewrite.

## Reproduction and raw files

Run from the repository root after installing the locked dependencies:

```sh
npm run build
mkdir -p .cache/test-strength/schema-colour-url
/usr/bin/time -p -o .cache/test-strength/schema-colour-url/time.txt \
  npx stryker run \
  --mutate 'src/schema/references.ts,src/color/check.ts,src/render/url.ts' \
  --reporters clear-text,json --coverageAnalysis perTest \
  --concurrency 2 --timeoutMS 20000 \
  > .cache/test-strength/schema-colour-url/run.log 2>&1
cp reports/mutation/mutation.json .cache/test-strength/schema-colour-url/mutation.json
```

The actual run used an ignored copy of `stryker.config.json` with these
settings and `jsonReporter.fileName` pointing directly to the cache path.
The command above uses the standard JSON output path and copies it afterwards;
it measures the same modules with the same test settings. Both suites come
from the existing configuration. Do not add `--ignoreStatic` when reproducing
this baseline. An initial CLI setup attempt rejected an unsupported
`--jsonReporter.fileName` flag before running tests; the config copy corrected it.

Raw files under `.cache/test-strength/schema-colour-url/`:

- `mutation.json`: Stryker sources, mutant replacements, outcomes and test coverage.
- `survivors.json`: all 22 reviewed survivors, with file, line, mutator, class
  and one-line reason; `class-counts.json` holds their totals.
- `counts.json`, `time.txt`, `run.log`, `environment.json`, `baseline.json`:
  counts, timing, run output, provenance and the recorded starting state.
- `stryker.config.json`: the isolated run settings; `cli-error.log`: the setup error.
- `summarize.py`: recounts the report and checks measured sources against the
  working tree; it writes unclassified candidates, not manual classifications.
- `probes.mjs`, `probes.json`: replay script and observed original/mutant results.

Recount with `python3 .cache/test-strength/schema-colour-url/summarize.py`;
replay probes with `node .cache/test-strength/schema-colour-url/probes.mjs`.
The per-survivor classification is manual and is not regenerated from a
mutator category. No raw report, production change, test rewrite or new CI
threshold is committed.

## Validation of this report

`npm run typecheck` and `npm run lint` passed.
`npx vitest related src/schema/references.ts src/color/check.ts src/render/url.ts --run`
passed all 723 tests in 64 affected files (7.17 seconds). Prettier and
`git diff --check` passed. Recounting the raw report after the documentation
change produced the same outcome counts and confirmed all three measured
sources still match the working tree. No drawing changed, so no sketch scorer
or pictures were needed. Browser checks remain for CI.
