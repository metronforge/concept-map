# MC/DC: contact tolerance verdicts

Partial audit measured on 5 December 2026 (local time). Before this experiment,
no fresh contact-tolerance decision report or independence pairs were documented.
This adds **three decisions, five condition obligations, four with existing
witnesses and one missing**. Two decisions contain a single condition; those
counts describe branch coverage, not compound MC/DC. Mutation coverage remains
two of four fresh groups, with 73 undetected mutants manually reviewed. No
source, test, band or threshold is changed.

## Decisions and existing witnesses

The decisions are in `src/layout/stages/uncertainty.ts`, called through
`contactInputs()` by the public checker and the narrower contact checks.
A vector lists conditions in source order; `-` means not evaluated.
Each row gives the false-result endpoint followed by the true-result endpoint.

| Decision / condition                                          | Existing trace pair             | Existing test witnesses                                                                                  |
| ------------------------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Invalid contact, line 19, A: gap is NaN                       | 000 → 1--                       | bands a label beside, near and over a line; the contact judge never turns a NaN gap into a clean verdict |
| Invalid contact, line 19, B: gap is negative infinity         | 000 → 01-                       | same two tests                                                                                           |
| Invalid contact, line 19, C: summed uncertainty is non-finite | missing: logical pair 000 → 001 | no existing true endpoint                                                                                |
| Clear contact, line 21: gap − uncertainty ≥ margin            | 0 → 1                           | bands a label beside, near and over a line (both endpoints)                                              |
| Defect band, line 25: gap + uncertainty < −tolerance          | 0 → 1                           | bands a label beside, near and over a line (both endpoints)                                              |

The band witnesses are in `test/unit/report/check.test.ts`; the invalid-gap
witness is in `test/unit/report/finite-geometry.test.ts`. Their assertions check
specific contact lists/bands or exceptions. The clear endpoint of the invalid
guard comes from a normal contact whose band is asserted, rather than only a
layout invocation. The finite-geometry test also asserts that positive infinity,
the gap to an empty shape, yields an empty list.

## Method and feasible inputs

The compound decision is A || B || C. Z3 enumerates unique-cause pairs while
excluding A && B: a NaN cannot equal negative infinity. The only independently
changing pairs are 000/100, 000/010 and 000/001. The trace preserves source
short-circuiting, records evaluation masks and separately records total pure
facts. Computing these three facts again has no side effects. The target
condition must be evaluated at both endpoints. The two existing pairs have
unique-cause total-fact vectors; the trace does not claim that later predicates
ran when an earlier predicate was true. Every observation's mask and outcome
are checked against the model.

C is not an infeasible defensive condition. `measured()` rejects individual
non-finite or negative allowances, but accepts finite positive allowances.
`requireFiniteDrawing()` bounds coordinates and extents, not uncertainty.
Two finite allowances of `Number.MAX_VALUE` overflow when added for a label
pair. A separate public `check()` probe with two labels establishes that zero
allowance passes and this overflow throws the expected contact exception.
**The original implementation handles it correctly; this is a missing existing
test witness, not a demonstrated production bug.** The probe runs against the
built, uninstrumented implementation and is excluded from existing-test counts.
Direct malformed internal shapes could also reach this guard.

The two band decisions are single comparisons after the finite guard. Defect
is evaluated only when the interval is not clear. Optional uncertainty metadata,
rounding to em, error text, shape-pair enumeration, node-overlap grid tolerance,
relation tolerance and option validation are outside these five obligations.
This is not a whole-checker MC/DC percentage.

## Boundary and assertion observations

Across all traced related tests, both sides of each band threshold occur, but
**neither exact equality occurs**: no gap − uncertainty equals margin, and no
gap + uncertainty equals −tolerance. Boolean pairs therefore do not establish
coverage against replacing ≥ with > or < with ≤. The uncertainty tests use
near-boundary examples, add both label allowances, compare scales, and ignore
saved measurement metadata. Their exact contact object assertions usefully
check the exposed em allowance; this audit gives no reason to delete them.
This is an additional assertion observation, not another survivor-classified
snapshot sample; checker mutation classification remains pending.

A provisional follow-up is a fast-check property for the three interval bands
at, above and below both boundaries, including scale and paired allowances,
plus an explicit overflow rejection case. Any changed compound guard needs
MC/DC witnesses. Final priority and thresholds await the remaining research
and the author's recommendation review. No new test or CI rule is added here.

## Measurement

The instrumented run includes both fast and slow suites: **985 tests in
84 files passed in 39.12 seconds**. It records 2,081 distinct attributed
observations and zero unattributed observations. A distinct observation is a
combination of test name, decision, vector, total facts, outcome and boundary
sign, not an invocation count. The observer and generator both deduplicate;
property seed suffixes alone are removed from test names. Five relevant source
files and all 220 unit-test files are hashed (225 files).

Raw scripts, observations, pairs, hashes, probe and logs stay in
`.cache/test-strength/mcdc-contacts/`. Its baseline records zero prior contact
reports/pairs, six preceding decision reports, two fresh mutation groups and
73 reviewed undetected mutants. Both saved mutation reports recount identically
with source equality verified. Random trials can alter observation totals;
compare pairs, fixed witnesses, boundary categories and hashes separately.

## Reproduce

Use locked Node dependencies and the external Z3 environment from the
[URL audit](mcdc.md). These are the complete scripts.

```sh
mkdir -p .cache/test-strength/mcdc-contacts
```

Save as `.cache/test-strength/mcdc-contacts/trace.config.mjs`:

```js
import { defineConfig } from "vitest/config";
import path from "node:path";
const output = path.resolve(".cache/test-strength/mcdc-contacts/trace.jsonl");
export default defineConfig({
  plugins: [
    {
      name: "observe-contact-decisions",
      enforce: "pre",
      transform(code, id) {
        if (!id.endsWith("/src/layout/stages/uncertainty.ts")) return;
        const edits = [
          [
            "Number.isNaN(gap) || gap === -Infinity || !Number.isFinite(uncertainty)",
            "traceInvalid([() => Number.isNaN(gap), () => gap === -Infinity, () => !Number.isFinite(uncertainty)], [Number.isNaN(gap), gap === -Infinity, !Number.isFinite(uncertainty)])",
          ],
          [
            "if (gap - uncertainty >= margin)",
            'if (traceOne("clear", gap - uncertainty >= margin, Math.sign(gap - uncertainty - margin)))',
          ],
          [
            'band: gap + uncertainty < -tolerance ? "defect" : "tight"',
            'band: traceOne("defect", gap + uncertainty < -tolerance, Math.sign(gap + uncertainty + tolerance)) ? "defect" : "tight"',
          ],
        ];
        for (const [needle, replacement] of edits) {
          if (code.split(needle).length !== 2)
            throw Error("Review source: " + needle);
          code = code.replace(needle, replacement);
        }
        return {
          code:
            `import { appendFileSync as traceWrite } from 'node:fs';
import { expect as traceExpect } from 'vitest';
const traceSeen = new Set();
function record(decision, vector, result, facts, boundary) {
  const test = traceExpect.getState().currentTestName?.replace(/ \\(with seed=-?\\d+\\)$/, '') ?? null;
  const row = {test, decision, vector, result, facts, boundary};
  const key = JSON.stringify(row);
  if (!traceSeen.has(key)) { traceSeen.add(key); traceWrite(${JSON.stringify(output)}, key + '\\n'); }
  return result;
}
function traceInvalid(operands, facts) {
  const vector = [null, null, null];
  const read = i => (vector[i] = !!operands[i]());
  const result = read(0) || read(1) || read(2);
  return record('invalid', vector, result, facts);
}
function traceOne(name, value, boundary) {
  return record(name, [value], value, [value], boundary);
}
` + code,
          map: null,
        };
      },
    },
  ],
  test: {
    include: ["test/unit/**/*.test.ts"],
    environment: "node",
    testTimeout: 20000,
  },
});
```

Save as `.cache/test-strength/mcdc-contacts/generate.py`:

```python
import hashlib,itertools,json,pathlib,z3
p=pathlib.Path('.cache/test-strength/mcdc-contacts')
raw=[json.loads(x) for x in p.joinpath('trace.jsonl').read_text().splitlines()]
unique={json.dumps(x,sort_keys=True):x for x in raw}
rows=[unique[k] for k in sorted(unique) if unique[k]['test']]
direct={
 'the contact judge never turns a NaN gap into a clean verdict',
 'keeps uncertain threshold contacts tight and exposes the allowance',
 'check > bands a label beside, near and over a line',
}
reports=[]
for name,n in [('invalid',3),('clear',1),('defect',1)]:
 selected=[x for x in rows if x['decision']==name]
 assert selected
 for r in selected:
  v=r['facts']
  assert r['result']==(any(v) if name=='invalid' else v[0])
  expected=[v[0],None if v[0] else v[1],None if v[0] or v[1] else v[2]] if n==3 else v
  assert r['vector']==expected
  if n==3: assert not(v[0] and v[1]) # A NaN gap cannot equal -Infinity.
 conditions=[]
 for i in range(n):
  a=z3.Bools(' '.join(f'a{j}' for j in range(n)))
  b=z3.Bools(' '.join(f'b{j}' for j in range(n)))
  s=z3.Solver()
  s.add(a[i]!=b[i],(z3.Or(*a) if n==3 else a[0])!=(z3.Or(*b) if n==3 else b[0]))
  s.add(*[a[j]==b[j] for j in range(n) if j!=i])
  if n==3: s.add(z3.Not(z3.And(a[0],a[1])),z3.Not(z3.And(b[0],b[1])))
  pairs=[]
  while s.check()==z3.sat:
   m=s.model()
   values=[z3.is_true(m.eval(x,model_completion=True)) for x in [*a,*b]]
   x,y=values[:n],values[n:]
   if x<y: pairs.append([x,y])
   s.add(z3.Or(*[x!=v for x,v in zip([*a,*b],values)]))
  witnesses=[]
  for pair in sorted(pairs):
   endpoints=[]
   for v in pair:
    matches=[r for r in selected if r['facts']==v and r['vector'][i] is not None]
    preferred=[r for r in matches if r['test'] in direct]
    endpoints.append((preferred or matches)[0] if matches else None)
   if all(endpoints): witnesses.append(dict(logical_pair=pair,observations=endpoints))
  conditions.append(dict(condition=i+1,possible_pairs=pairs,existing_pairs=len(witnesses),witnesses=witnesses))
 reports.append(dict(decision=name,conditions=conditions,vectors=sorted(set(tuple(r['vector']) for r in selected),key=str),facts=sorted(set(tuple(r['facts']) for r in selected)),boundaries=sorted(set(str(r.get('boundary')) for r in selected)),observations=len(selected)))
files=['src/layout/stages/uncertainty.ts','src/layout/stages/contact-inputs.ts','src/layout/stages/drawn.ts','src/layout/stages/finite-domain.ts','src/layout/measured.ts',*sorted(str(f) for f in pathlib.Path('test/unit').rglob('*.test.ts'))]
hashes={f:hashlib.sha256(pathlib.Path(f).read_bytes()).hexdigest() for f in files}
p.joinpath('source-test-hashes.json').write_text(json.dumps(hashes,indent=2)+'\n')
result=dict(solver=z3.get_version_string(),decisions=len(reports),conditions=sum(len(r['conditions']) for r in reports),pairs_present=sum(c['existing_pairs']>0 for r in reports for c in r['conditions']),pairs_missing=sum(c['existing_pairs']==0 for r in reports for c in r['conditions']),attributed_distinct_observations=len(rows),unattributed_distinct_observations=sum(not x['test'] for x in unique.values()),reports=reports)
p.joinpath('pairs.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({k:v for k,v in result.items() if k!='reports'},indent=2))
for r in reports:
 print(r['decision'],r['vectors'],r['facts'],r['boundaries'])
 for c in r['conditions']:
  print(c['condition'],[(w['logical_pair'],[x['test'] for x in w['observations']]) for w in c['witnesses']])
```

Save as `.cache/test-strength/mcdc-contacts/probe.mjs`:

```js
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { check } from "../../../dist/layout/index.js";
import { ResolvedMapSchema } from "../../../dist/schema.js";
const map = ResolvedMapSchema.parse(
  JSON.parse(readFileSync("test/fixtures/map.json", "utf8")),
);
map.edges.ab.label = { text: "one", at: [0, 80] };
map.edges.other = { ...map.edges.ab, label: { text: "two", at: [18.93, 80] } };
const run = (uncertainty) =>
  check(map, map, {
    measureLabel: () => ({ width: 20, height: 12, uncertainty }),
  });
assert.doesNotThrow(() => run(0));
assert.throws(
  () => run(Number.MAX_VALUE),
  /contact of label:ab and label:other is not finite/,
);
const result = {
  finite_allowance_passes: true,
  finite_allowances_overflow_rejected: true,
};
writeFileSync(
  ".cache/test-strength/mcdc-contacts/probe.json",
  JSON.stringify(result, null, 2) + "\n",
);
console.log(result);
```

Run:

```sh
npm run build
rm -f .cache/test-strength/mcdc-contacts/trace.jsonl
npx vitest related src/layout/stages/uncertainty.ts --run --config .cache/test-strength/mcdc-contacts/trace.config.mjs
/tmp/concept-map-209-mcdc-venv/bin/python .cache/test-strength/mcdc-contacts/generate.py
node .cache/test-strength/mcdc-contacts/probe.mjs
npm run typecheck
npm run lint
npx vitest related src/layout/stages/uncertainty.ts --run
npx prettier --check docs/evidence/test-strength/README.md docs/evidence/test-strength/mcdc-contacts.md
git diff --check
```

`trace.jsonl` holds existing-test observations; `pairs.json` holds the solver
pairs and concrete witnesses; `source-test-hashes.json` records provenance;
`probe.json` records the two separate overflow-probe outcomes.

## Validation

Scripts extracted from this report reproduced every pair, fixed witness,
boundary category, all 2,081 attributed observations, zero unattributed
observations and all 225 hashes exactly: 985 tests in 84 files passed in
34.93 seconds. The separate overflow probe reproduced both outcomes.
The uninstrumented fast related run passed 801 tests in 77 files (7.82 seconds).
Build, type check, lint, Prettier, the evidence line limit and `git diff --check`
passed. Both mutation recounts are unchanged, with source equality verified.
No sketch scorer, picture or browser test is affected by this documentation-only
change. Full verification is not due in iteration 7; it passed in iteration 6.
The remaining mutation groups, cheaper modes, schema/reference decisions,
hint interactions and final author recommendation remain unfinished. No DONE
or STOP is written.
