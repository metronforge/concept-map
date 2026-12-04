# Exact assertions and the first survivor sample

Measured on 4 December 2026. This audits both unit suites without changing
production code, tests or CI rules. It replaces the historical text-search
counts with a reproducible TypeScript syntax scan and a manual sample.
The three mutation groups still awaiting reruns are outside this sample.

## Counts and limits

The scan covers 220 `test/unit/**/*.test.ts` files: 211 fast and nine slow.
Counts are assertion **sites**, not executed cases or defective tests.
Loops and parameterised tests count once. Categories can occur in the same
test and must not be added to estimate a number of tests.

| Syntactic category                                       | Fast | Slow | Total |
| -------------------------------------------------------- | ---: | ---: | ----: |
| `toBe` with a numeric literal, including signed literals |  140 |    6 |   146 |
| `toEqual` / `toStrictEqual` with a literal object        |  108 |    0 |   108 |
| `toEqual` / `toStrictEqual` with a literal array         |  417 |   15 |   432 |
| `toBeCloseTo`                                            |   21 |    4 |    25 |
| Snapshot matcher calls                                   |    0 |    0 |     0 |
| `fc.property` calls                                      |   50 |    5 |    55 |
| `fc.asyncProperty` calls                                 |    0 |    0 |     0 |

A literal-object comparison can check a format default or a mathematical
contract. It is not automatically a snapshot that should become a property.
Array counts include empty arrays and arrays containing asymmetric matchers.
The scan recognises direct `expect(...)` chains, including `.not`, but not
aliases, computed matcher names or wrapper assertions. Object comparisons
against variables, function calls or imported fixtures are excluded. The
manual sample below explicitly includes one such comparison. These counts
are review candidates, not a repository-wide count of assertions that pin
wrong behaviour. Browser and package tests are outside the scan.

## Manual sample against the survivors

Eight assertion sites were selected deliberately from colour, pin-format
and relation-hint tests near the measured survivors. This is a diagnostic
sample, not a random estimate of the entire suite. Paths are under
`test/unit/`; line numbers identify the assertions on this revision.

| Assertion                                                               | What the value checks                               | Comparison with measured survivors                                                                    |
| ----------------------------------------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `color-check.test.ts:24`, empty defect list                             | The default theme has no defects                    | Does not inspect metric entries; survives contrast-list mutant 4                                      |
| `color-check.test.ts:67`, ratio 16.09895                                | Known foreground/background contrast calculation    | Selects one metric with `find`; an extra malformed entry is invisible to this assertion               |
| `color-check.test.ts:81`, ratio 3.544886                                | Known layer contrast calculation                    | Same selective lookup; does not check the whole metric list                                           |
| `color-check.test.ts:164`, attached report equals `checkColors(former)` | Strict error preserves the report                   | Both calls contain the same extra entry under mutant 4; equality proves consistency, not record shape |
| `layout/pin-format.test.ts:30`, complete parsed pin object              | Schema preserves coordinates and strength           | Useful format example; cannot exercise missing negative reference positions                           |
| `layout/pin-format.test.ts:81`, centre distance 300                     | Two requested pins preserve their stated spacing    | A geometric relation, not an unexplained engine coordinate; no evidence here supports deleting it     |
| `layout/relation-hints.test.ts:50`, parsed between object               | Schema inserts fraction, axes and strength defaults | Useful default contract; does not test unknown endpoints                                              |
| `layout/relation-hints.test.ts:107`, seven verdict booleans             | Each supplied geometry gets its expected verdict    | Useful case vector; negative reference partitions remain separate from geometry verdicts              |

All 22 currently measured survivors were compared with their existing
manual classifications: two equivalent, 13 untested input partitions,
one missing oracle and six unread messages. **Zero of these 22 is explained
by an exact-value assertion used where a property was needed.** This does
not clear the remaining mutation groups or the whole repository.

The contrast-list survivor explains a concrete weakness in the sample:
checking a report against another call to the same function does not prove
the public metric shape. Three sampled assertions miss that same malformed
entry, and the default defect-list check does too. This is one survivor,
not four independent production defects. The existing colour property for
equal layer colours already tests a general defect contract, but does not
validate every contrast record.

URL survivors 28 and 31 concern an internal-space input absent from the
safe/unsafe URL tables; replacing a boolean expectation with a property
without expanding inputs would not expose them. Reference survivors concern
missing positions, repeats and agreeing sides. Their negative cases use
`toThrow` with diagnostic substrings; the sampled format objects do not
cause those gaps. The original production code passes the distinguishing
probes recorded in the mutation report.

For a follow-up, retain the sampled calculation/default examples and add a
fast-check property checking every emitted metric record and its finite
values. Generate invalid references in every hint node position and vary
URL internal whitespace. Use MC/DC for compound strict-mode and dispatch
conditions. There is no evidence in this sample to delete an existing
assertion or impose a numeric assertion quota. The final recommendation
still needs the other mutation groups and their survivor samples.

## Reproduce the scan

From the repository root, with locked dependencies installed:

```sh
mkdir -p .cache/test-strength/snapshots
cat > .cache/test-strength/snapshots/audit.mjs <<'JS'
import ts from 'typescript';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const files = execFileSync('rg', ['--files', 'test/unit'], { encoding: 'utf8' })
  .trim().split('\n').filter(f => f.endsWith('.test.ts')).sort();
const counts = {}, rows = [], hashes = {};
const numeric = n => n && (ts.isNumericLiteral(n) ||
  (ts.isPrefixUnaryExpression(n) && [ts.SyntaxKind.MinusToken, ts.SyntaxKind.PlusToken].includes(n.operator) && ts.isNumericLiteral(n.operand)));
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  hashes[file] = createHash('sha256').update(text).digest('hex');
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const suite = file.endsWith('.slow.test.ts') ? 'slow' : 'fast';
  const add = (kind, node) => {
    counts[suite] ??= {};
    counts[suite][kind] = (counts[suite][kind] ?? 0) + 1;
    rows.push({file, line: source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1,
      kind, text: node.getText(source)});
  };
  const visit = node => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const method = node.expression.name.text;
      // A syntactic expect(...) chain, including .not and .resolves.
      const receiver = node.expression.expression.getText(source);
      const assertion = /^expect\(/.test(receiver);
      const arg = node.arguments[0];
      if (assertion && method === 'toBe' && numeric(arg)) add('numericToBe', node);
      if (assertion && ['toEqual', 'toStrictEqual'].includes(method) && arg) {
        if (ts.isObjectLiteralExpression(arg)) add('objectEquality', node);
        if (ts.isArrayLiteralExpression(arg)) add('arrayEquality', node);
      }
      if (assertion && method === 'toBeCloseTo') add('closeTo', node);
      if (assertion && /^(toMatchSnapshot|toMatchInlineSnapshot|toThrowErrorMatchingSnapshot|toThrowErrorMatchingInlineSnapshot)$/.test(method)) add('snapshot', node);
      if (node.expression.expression.getText(source) === 'fc' && ['property', 'asyncProperty'].includes(method)) add(method, node);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}
const result = {files: files.length, fastFiles: files.filter(f => !f.endsWith('.slow.test.ts')).length,
  slowFiles: files.filter(f => f.endsWith('.slow.test.ts')).length, counts, hashes, rows};
writeFileSync(process.argv[2], JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({files: result.files, fastFiles: result.fastFiles, slowFiles: result.slowFiles, counts}));
JS
node .cache/test-strength/snapshots/audit.mjs .cache/test-strength/snapshots/recount.json
```

The JSON includes each matching assertion with path, line and text, plus
SHA-256 hashes for all 220 scanned files. The raw before/after scans,
eight-site manual review, baseline and check logs stay in
`.cache/test-strength/snapshots/`. The mutation report and per-survivor list
stay in `.cache/test-strength/schema-colour-url/`; see
[mutation reproduction](mutation.md#reproduction-and-raw-files) for generating
that report. No raw files are committed.

## Validation and remaining work

Before the documentation change there was no fresh snapshot-audit report.
The before/after scan counts and all 220 test-file hashes match. The mutation
recount still has 251 mutants, 229 killed, no timeouts and 22 survivors;
all three measured production sources match the recorded Stryker source.
After rebuilding, all 15 original/mutant probe outcomes also reproduce exactly.
The eight-site sample adds evidence about assertion quality without claiming
that every literal comparison has been reviewed.

Type checks, lint and related unit tests for the three sampled production
modules passed: 723 tests in 64 files, 6.69 seconds. Build, Prettier and
`git diff --check` also passed. No
production or test file changes, drawing changes, affected sketch scorer,
pictures or browser runs are involved. Full verification is not due in
iteration 4, and the overall research remains incomplete. The remaining
mutation groups, promised-invariant inventory, hint interactions and MC/DC
still need measurement before the author receives a final recommendation.
