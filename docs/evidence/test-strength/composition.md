# Mutation baseline for layout composition and sketch selection

This report measures the six composition and selection modules at source
commit `de9cce37bc81ed24bb439378817fffab4b7c7a2b` on 4 December 2026.
It complements [the schema, colour and URL baseline](mutation.md). The
checker and relation groups still need fresh measurements. The earlier
composition report used older sources and excluded static mutants; it is
historical evidence rather than a comparable before/after score.

## Method

Both fast and slow suites were eligible through `vitest.all.config.ts`.
Stryker's initial affected-test run passed 909 tests in 130 seconds
(101,988 ms net test time and 28,841 ms overhead). Mutation runs used
per-test coverage, four workers and a 20,000 ms timeout allowance. Static
mutants were included. The weekly configuration and thresholds were unchanged.

Environment: Node 24.12.0, Intel Core Ultra 9 185H, 22 logical processors
available to Node. Type checking, lint, related tests and full verification
ran during part of the mutation run. Its wall time is the observed elapsed
time under that overlap, not a performance comparison with earlier runs.

## Results

Wall time: **1,627.12 seconds (27 min 7 s)**; Stryker reported 27 min 5 s
internally. There were 56 static mutants among 337 generated mutants. None
was ignored. No mutant timed out or had a compile error.

| Module                             | Mutants | Killed | Timed out | Survived | No coverage |  Score |
| ---------------------------------- | ------: | -----: | --------: | -------: | ----------: | -----: |
| `src/layout/place-with-hints.ts`   |      78 |     77 |         0 |        1 |           0 | 98.72% |
| `src/layout/select-sketch.ts`      |      44 |     41 |         0 |        3 |           0 | 93.18% |
| `src/layout/sketch-preferences.ts` |      33 |     24 |         0 |        9 |           0 | 72.73% |
| `src/layout/joint-safety.ts`       |      31 |     30 |         0 |        1 |           0 | 96.77% |
| `src/layout/inspect-routes.ts`     |      99 |     84 |         0 |       15 |           0 | 84.85% |
| `src/layout/routing-defects.ts`    |      52 |     30 |         0 |       15 |           7 | 57.69% |
| Total                              |     337 |    286 |         0 |       44 |           7 | 84.87% |

Score is `(killed + timed out) / mutants`, including uncovered mutants in
the denominator. Seven mutants at `routing-defects.ts:49` have no coverage:
the mapping from detached, empty or disconnected routes to contact identities
is not reached. Penetration mapping is reached. This is a gap in the routing
comparison helper, not evidence that the public route checker lacks tests.

## Manual classification

All **51 undetected mutants** were reviewed individually: 44 survivors and
seven without coverage. The table includes both. Categories describe the
missing distinction, rather than the mutation operator. An untested branch
can be an absent input combination on an executed line. A missing oracle
means tests execute the affected output but do not check its contract.

| Module                  | Equivalent | Untested branch | Snapshot/exact value | Missing oracle | Unread message | Total |
| ----------------------- | ---------: | --------------: | -------------------: | -------------: | -------------: | ----: |
| Hint composition        |          0 |               1 |                    0 |              0 |              0 |     1 |
| Sketch selection        |          1 |               1 |                    0 |              1 |              0 |     3 |
| Preference preservation |          1 |               8 |                    0 |              0 |              0 |     9 |
| Joint safety            |          0 |               1 |                    0 |              0 |              0 |     1 |
| Route inspection        |          2 |               9 |                    0 |              4 |              0 |    15 |
| Routing defects         |          0 |              10 |                    0 |             12 |              0 |    22 |
| Total                   |          4 |              30 |                    0 |             17 |              0 |    51 |

Representative equivalent mutants:

- `select-sketch.ts:92`, mutant 303: remove `maxBends !== undefined`.
  With no limit, `joint.bends > undefined` is false through comparison with
  `NaN`; the guard cannot change the result for valid numeric bend counts.
- `sketch-preferences.ts:19`, mutant 335: remove the defined-path check.
  `checkHints` obtains every path from `statedHints`, which always supplies
  `layout.hints[index]`.
- `inspect-routes.ts:25`, mutant 5: use a string in the no-hints fallback.
  It has no hint kind or strength, so it still produces an empty pin set.
  Mutant 18 adds an inert string to that set instead: it cannot match any
  contact identity, all of which have generated prefixes.

Representative absent input combinations:

- `routing-defects.ts:49`, mutants 234–240: the seven uncovered route-identity
  mutations. Probes distinguish lost endpoint suffixes and invented suffixes
  on disconnected routes. Mutant 243 at line 52 also survives because the
  non-penetration case is absent; it returns `NaN` instead of a zero gap.
- `sketch-preferences.ts:5–9`, mutants 312, 314, 315 and 316: remove
  `sameRank`, `align`, `between` or `equalSpacing` from the preservation set.
  Tests protect preferred `relation` hints, but do not isolate each of these
  other honoured-to-broken transitions in this guard.
- `inspect-routes.ts:112`, mutants 90, 91 and 93: change membership in the
  stage's constraint list. Four covering tests do not isolate a broken
  absolute hint whose path matches one of several active constraints.
  Probes show these mutants wrongly defer the matching broken pin.

Representative missing oracles:

- `routing-defects.ts:37`, mutant 221: replace the entire overlap contact
  object with `{}`. Seven covering tests still pass. They include collection
  totals, selected drawings and the intentional required-pin overlap case;
  other guards or unchecked outputs mask loss of this contact.
- `routing-defects.ts:52`, mutants 244–247: penetration contacts retain the
  expected identifiers while their gap becomes zero or positive. Endpoint
  tests check selected fields, not the gap contract. Likewise, overlap-gap
  mutants 225 and 226 survive at line 41.
- `select-sketch.ts:70`, mutant 286: replace a preference-loss decision
  with `{}`. The caller still chooses the existing drawing because its
  variant is not `joint`. Geometry assertions pass, but the decision has no
  valid variant or reason. This is a metadata oracle gap, not an unread
  human error message.

There were no snapshot/exact-value or unread-message cases in this group.
That does not complete the broader assertion audit. These are mutant counts,
not counts of independent missing tests.

## Production contract bug: overlap-contact gap units

Review of the unchecked gap fields found a bug in the **original code**,
independent of mutation replay. `Contact.gap` is documented in em in
`src/layout/stages/quality.ts`. Ordinary contacts divide by text size in
`stages/uncertainty.ts`, and route penetration depth is also normalized.
However, `routing-defects.ts:41` copies the smaller overlap extent directly
from `nodeOverlaps` in drawing units into a `Contact`.

A two-box, no-edge reproduction isolates the mismatch:

| Drawing scale | Overlap width × height | Text size | Expected gap in em | Returned gap |
| ------------- | ---------------------: | --------: | -----------------: | -----------: |
| 1             |                20 × 10 |        10 |                 -1 |          -10 |
| 2             |                40 × 20 |        20 |                 -1 |          -20 |

This is an internal numeric-contract bug. The two production callers found
today do not consume gap magnitudes: `createRouteInspector` uses contact
identities, and `safeJointSketch` checks whether any new contacts exist.
The public overlap report retains its documented drawing-unit intersection
box; this finding does not establish a wrong public overlap verdict or a
change in layout acceptance.

Reproduce without applying any mutant:

```sh
npm run build
node --input-type=module <<'JS'
import { ResolvedMapSchema } from './dist/schema.js';
import { newRoutingDefects } from './dist/layout/routing-defects.js';
for (const scale of [1, 2]) {
  const box = values => values.map(value => value * scale);
  const before = ResolvedMapSchema.parse({
    format: 3, id: 'gap', title: 'Gap', viewBox: box([500, 500]),
    layers: { l: { label: 'Layer' } },
    nodes: {
      a: { label: 'A', layer: 'l', box: box([0, 0, 40, 40]) },
      b: { label: 'B', layer: 'l', box: box([100, 100, 40, 40]) },
    },
    edges: {},
    scenarios: [{ id: 'all', label: 'All', steps: [{ id: 'one', title: 'One', text: '' }] }],
  });
  const after = structuredClone(before);
  after.nodes.b.box = box([20, 30, 40, 40]);
  console.log({ scale, expectedGapEm: -1,
    actual: newRoutingDefects(before, before, after, { textSize: 10 * scale }) });
}
JS
```

The equivalent cached script `overlap-gap.mjs` also checks both original
results and writes `overlap-gap.json`.
Found by survivor classification, fixed in #218. The author confirmed the
contract and authorized continued research without waiting for that separate
fix. It uses a fast-check property over depth, scale and text size; no compound
guard changed. The mutation numbers above were measured before the fix.
This research does not change `routing-defects.ts` or rewrite its tests.
The remaining research and final recommendation are still unfinished.

## Probe scope and validation

All 47 non-equivalent undetected mutants have a distinguishing in-memory
probe. Every original/mutant output was reviewed against the helper's contract.
Some probes isolate private decisions; they establish a missing distinction,
not an end-to-end layout regression for every mutant. Upstream required-safety
checks, for example, can mask a helper that wrongly tracks required hints as
preferences. Four equivalence classifications rest on the source arguments
above rather than failure to find an input.

The replay helper wraps expression replacements in parentheses to preserve
their AST precedence. Initial probe setup exposed a precedence issue in a
raw textual logical replacement and a label position that did not create the
intended contact; these were corrected in the ignored harness, not production.

`npm run typecheck`, `npm run lint` and all 725 related unit tests in 71 files
passed (related run: 9.03 seconds). Full `npm run verify` passed with the
unchanged 60-second fast-suite budget explicitly selected; its 1,733 fast
tests took 15.6 seconds including command startup. Instrumented Stryker time
is a separate measurement. Formatting, source-hash checks and recounting
passed; all 47 probes and the unit-mismatch reproduction repeated identically.
No drawing changed, so no sketch
scorer, pictures or browser tests were run.

## Reproduction and raw files

Run from the repository root with the locked dependencies installed:

```sh
npm run build
mkdir -p .cache/test-strength/composition
/usr/bin/time -p -o .cache/test-strength/composition/time.txt \
  npx stryker run \
  --mutate 'src/layout/{place-with-hints,select-sketch,sketch-preferences,joint-safety,inspect-routes,routing-defects}.ts' \
  --reporters clear-text,json --coverageAnalysis perTest \
  --concurrency 4 --timeoutMS 20000 \
  > .cache/test-strength/composition/run.log 2>&1
cp reports/mutation/mutation.json .cache/test-strength/composition/mutation.json
```

The actual run used an ignored copy of the existing Stryker configuration,
with the same six explicit paths and settings and `jsonReporter.fileName`
pointing directly to the cache directory. The command above copies the
standard JSON output instead. Do not add `--ignoreStatic`.

Raw files stay under `.cache/test-strength/composition/`:

- `mutation.json`: measured sources, replacements, outcomes and covering tests.
- `survivors.json`: manual review of every survivor, including file, line,
  mutator, class and reason; `class-counts.json`: counts per module and class.
- `counts.json`, `baseline.json`, `environment.json`, `time.txt`, `run.log`
  and `stryker.config.json`: outcomes, starting counts, source hashes and run settings.
- `summarize.py`: recounts outcomes and validates reviewed entries and source
  hashes; it generates candidates, never their classifications.
- `module-at.mjs`: transpiles individual replacements in memory against built
  dependencies without changing production files.
- `manual-review.py`: handwritten findings keyed by individual mutant id.
- `probes.mjs`, `probes.json`, `probes.log`: all 47 distinguishing probes and
  their observed outputs; run with `node .cache/test-strength/composition/probes.mjs`.
- `overlap-gap.mjs`, `overlap-gap.json`: the original-code unit-mismatch reproduction.
- `build.log`, `typecheck.log`, `lint.log`, `related.log`, `verify.log`:
  validation output.

Recount with `python3 .cache/test-strength/composition/summarize.py`.
Manual classifications cannot be regenerated by a script that sorts mutator
names. No raw report, production change, test rewrite or threshold is committed.
