# Composition survivor assertion sample

Measured on 5 December 2026. This extends the [first assertion audit](snapshots.md)
with ten deliberately selected assertion sites near composition survivors.
There are now 18 manually sampled sites across two measured mutation groups.
This is a diagnostic sample, not a repository-wide estimate of weak tests.
No production code, test or threshold changes are included.

## Baseline and scope

The syntax scan still covers 220 files (211 fast, nine slow): 146 numeric
`toBe` sites, 108 literal-object equalities, 432 literal-array equalities,
25 `toBeCloseTo` calls, 55 synchronous properties and no snapshot matchers.
All scanned file hashes match the first audit. The two mutation recounts
also match: schema/colour/URL has 229 killed and 22 survived; composition
has 286 killed, 44 survived and seven without coverage. Neither has timeouts.
No new Stryker run or mutation-score improvement is claimed here.

The existing manual classification of the 51 composition undetected mutants
is four equivalent, 30 untested input combinations and 17 missing oracles.
None is classified as snapshot/exact value or unread message. Together with
the first group, all 73 reviewed undetected mutants have zero snapshot-class
cases. This does not establish that all exact assertions are appropriate.
The checker and relation mutation groups remain outside the sample.

## Ten additional assertion sites

Paths below are under `test/unit/layout/`. Each row counts one assertion
site; a parameterised site is counted once. The scan omits `toMatchObject`,
variable comparisons and `toHaveLength`; the manual review includes them.

| Assertion                          | Contract checked                                                   | Finding against measured survivors                                                                                                                 |
| ---------------------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `routing-defects.test.ts:105`      | Initial drawing has one hard defect                                | Useful precondition for an equal-total identity swap; the following assertion also checks the replacement contact. No reason to delete the number. |
| `routing-defects.test.ts:107`      | The new contact names the box and step                             | Exact identity is meaningful. The helper at line 15 projects away band and gap; this assertion cannot establish their values.                      |
| `routing-endpoints.test.ts:28`     | Penetration identifies the affected node, edge and defect band     | The asymmetric object excludes gap; mutants 244–247 return zero or positive gap and still match.                                                   |
| `routing-endpoints.test.ts:44`     | A self-loop produces one contact                                   | Correct multiplicity alone accepts all four gap mutants.                                                                                           |
| `routing-endpoints.test.ts:65`     | Fractional translations retain contact identity and band           | A generated input with partial output checks still misses the gap. Five fixed ticks reproduce the blind spot for all four mutants.                 |
| `routing-endpoints.test.ts:68`     | Repeated calls return the same contacts                            | Useful determinism check; both calls repeat the same corrupted gap. It is not an independent gap oracle.                                           |
| `select-sketch.slow.test.ts:34`    | A book-map choice reports its variant, reason, measures and counts | A detailed useful example on the improvement path. It does not exercise the preference-loss metadata branch of survivor 286.                       |
| `select-sketch.slow.test.ts:78`    | Selection returns the proposal drawing                             | Equality with another production call checks composition consistency. It does not independently prove the drawing's geometry is valid.             |
| `joint-resolution.slow.test.ts:87` | Resolution preserves every routed box's dimensions                 | Equality to the pre-resolution dimensions expresses a general preservation relation, not arbitrary pinned coordinates. Keep it.                    |
| `relation-sketch.test.ts:90`       | A relation remains honoured after sketch selection                 | Useful geometry oracle, but does not inspect decision metadata; survivor 286 can preserve the selected drawing with an empty decision.             |

The gap pattern is supported by four distinct mutants and three assertion
sites, not four independent production bugs. Mutants 244–246 zero the gap;
247 makes it positive. The original code returns a negative gap on every
sampled input. These are unchecked output contracts, not evidence that the
original implementation is wrong. The separately discovered overlap-gap
unit bug was found by survivor classification and fixed in #218; this
sample replays the recorded sources from before that fix, which still match
the current checkout. It does not apply or wait for that fix.

## Replay and limits

The replay below uses the exact three penetration paths and self-loop input
from the existing tests, and five fixed translations from the property's
integer domain: -10000, -1, 0, 1 and 10000 ticks, divided by 64. For each of
four mutants it checks three paths, one self-loop and five translations:
**36 original/mutant comparisons across three assertion sites**. The
translation repeat assertion is also checked. It compares the same selected
fields or length as the existing assertions and separately inspects gap.
This is a deterministic probe, not a rerun of the property's 1,000 random
cases, a new unit test, or a new mutation baseline.

The script checks current source against the recorded source, verifies the
four Stryker outcomes, checks input immutability, and records full contacts
and SHA-256 hashes. Before/after outputs must match exactly. The raw manual
review and both scans remain in `.cache/test-strength/snapshots/`.

From the repository root, install locked dependencies, run `npm run build`
and generate the composition report with the [recorded command](composition.md#reproduction-and-raw-files).
Then run:

```sh
mkdir -p .cache/test-strength/snapshots
cat > .cache/test-strength/snapshots/composition-sample.mjs <<'JS'
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import { ResolvedMapSchema } from '../../../dist/schema.js';
const fixture = JSON.parse(fs.readFileSync('test/fixtures/map.json'));
const file = 'src/layout/routing-defects.ts';
const report = JSON.parse(fs.readFileSync('.cache/test-strength/composition/mutation.json'));
assert.equal(fs.readFileSync(file, 'utf8'), report.files[file].source);

async function moduleAt(file, id) {
  let source = report.files[file].source;
  if (id !== undefined) {
    const m = report.files[file].mutants.find(m => m.id === id);
    const offset = p => source.split('\n').slice(0, p.line - 1)
      .reduce((n, l) => n + l.length + 1, 0) + p.column - 1;
    source = source.slice(0, offset(m.location.start)) + `(${m.replacement})`
      + source.slice(offset(m.location.end));
  }
  let js = ts.transpileModule(source, {compilerOptions: {
    module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2023,
  }}).outputText;
  const base = pathToFileURL(path.resolve(file.replace(/^src\//, 'dist/').replace(/\.ts$/, '.js')));
  js = js.replace(/from (["'])(\.[^"']+)\1/g,
    (_, q, relative) => `from ${q}${new URL(relative, base).href}${q}`);
  return import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
}

const clean = () => {
  const map = ResolvedMapSchema.parse(fixture);
  map.scenarios[0].repeatBadges = [];
  delete map.edges.ab.badge;
  return map;
};
const rows = [];
for (const id of ['244', '245', '246', '247']) {
  assert.equal(report.files[file].mutants.find(m => m.id === id).status, 'Survived');
  const original = await moduleAt(file);
  const mutant = await moduleAt(file, id);
  const compare = (site, label, before, after, projection, expected) => {
    const saved = structuredClone({ before, after });
    const a = original.newRoutingDefects(before, before, after);
    const b = mutant.newRoutingDefects(before, before, after);
    assert.deepEqual(projection(a), expected);
    assert.deepEqual(projection(b), expected);
    assert.equal(a.length, 1);
    assert.ok(a[0].gap < 0);
    assert.ok(b[0].gap >= 0);
    assert.notDeepEqual(a, b);
    assert.deepEqual({ before, after }, saved);
    rows.push({id, site, label, original: a, mutant: b});
  };
  const fields = contacts => contacts.map(({a, b, band}) => ({a, b, band}));
  for (const [label, path, node] of [
    ['source', 'M35,40 V20 H80 V100 H35', 'a'],
    ['target', 'M35,40 V120 H80 V100 H35', 'b'],
    ['duplicate points', 'M35,40 L35,40 V20 H80 V100 H35', 'a'],
  ]) {
    const before = clean(), after = structuredClone(before);
    after.edges.ab.path = path;
    compare('routing-endpoints.test.ts:28', label, before, after, fields,
      [{a: `node:${node}`, b: 'line:ab', band: 'defect'}]);
  }
  {
    const before = clean();
    before.edges.ab.to = 'a';
    before.edges.ab.path = 'M60,20 H80 V30 H60';
    const after = structuredClone(before);
    after.edges.ab.path = 'M60,20 H40 V30 H60';
    compare('routing-endpoints.test.ts:44', 'self-loop', before, after,
      contacts => contacts.length, 1);
  }
  for (const ticks of [-10000, -1, 0, 1, 10000]) {
    const shift = ticks / 64, before = clean();
    for (const n of Object.values(before.nodes)) n.box[0] += shift;
    before.edges.ab.path = `M${35 + shift},40 V100`;
    const after = structuredClone(before);
    after.edges.ab.path = `M${35 + shift},40 V20 H${80 + shift} V100 H${35 + shift}`;
    compare('routing-endpoints.test.ts:65', `ticks=${ticks}`, before, after, fields,
      [{a: 'node:a', b: 'line:ab', band: 'defect'}]);
    const repeated = mutant.newRoutingDefects(before, before, after);
    assert.deepEqual(repeated, mutant.newRoutingDefects(before, before, after));
  }
}
const hashes = Object.fromEntries([file, 'test/unit/layout/routing-endpoints.test.ts',
  '.cache/test-strength/composition/mutation.json'].map(path =>
  [path, createHash('sha256').update(fs.readFileSync(path)).digest('hex')]));
const output = {mutants: 4, sites: 3, comparisons: rows.length, hashes, rows};
fs.writeFileSync(process.argv[2], JSON.stringify(output, null, 2) + '\n');
console.log(JSON.stringify({mutants: 4, sites: 3, comparisons: rows.length}));
JS
node .cache/test-strength/snapshots/composition-sample.mjs .cache/test-strength/snapshots/composition-sample-replay.json
```

Re-run the syntax scan using the complete script in the [first audit](snapshots.md#reproduce-the-scan).
Recount mutation reports with the two existing `summarize.py` scripts in
`.cache/test-strength/composition/` and `.cache/test-strength/schema-colour-url/`.
The per-survivor reasons remain manual evidence; the replay does not
regenerate classifications from mutation operators.

## Follow-up recommendation

Retain the sampled identity, multiplicity, determinism and preservation
assertions. Add fast-check properties over every emitted routing contact:
identities and band must be valid, gaps finite, penetration gaps negative
with the documented depth, and overlap gaps invariant under simultaneous
geometry/text-size scaling. Cover detached, empty and disconnected routes
separately; their seven uncovered mutants are an input gap, not a weak
numeric expectation. Cross-check geometric facts with an independent
calculation rather than another call to the same report builder.

Add decision-shape and reason checks for preference-loss selection, alongside
the existing geometry checks. Include MC/DC for its compound guards and
honoured-to-broken transitions for every protected hint kind. These proposals
are for the author's final recommendation and follow-up issues; no tests
are rewritten here. Remaining mutation groups, cheaper mutation modes and
hint interactions are still required before the overall research is done.

## Validation

Type checks, lint and 725 related fast tests in 71 files passed (6.45 s).
All 47 earlier distinguishing composition probes still pass. The report's
extracted script reproduces all 36 comparisons and recorded hashes exactly;
the syntax scan and both mutation recounts are unchanged. No drawing or
source changed, so no sketch scorer, picture or browser test is involved.
Full verification is not due in iteration 10; iteration 9 ran it. This
report completes the composition assertion sample, not the overall research.
