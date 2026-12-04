# MC/DC: schema refinements

Measured on 5 December 2026. Before this iteration, no fresh schema-refinement
decision report or pairs were documented. The application has **three custom
refinement decisions, each with one condition, all with existing true/false
witnesses**. There are no compound Boolean expressions in these callbacks.
These are three single-condition obligations, not three compound MC/DC results.
The two fresh mutation groups and 73 manually reviewed undetected mutants are
unchanged; the hint schema itself has not received a fresh mutation run.

## Decisions and existing witnesses

| Decision         | Source                   | Condition                         | False / true inputs               | Existing / obligations |
| ---------------- | ------------------------ | --------------------------------- | --------------------------------- | ---------------------: |
| Fraction order   | `src/schema/hints.ts:10` | `k < n`                           | `[2, 2]` / `[1, 2]`               |                  1 / 1 |
| Unique axes      | `src/schema/hints.ts:15` | set size equals array length      | `["x", "x"]` / `["x"]`            |                  1 / 1 |
| Undeclared layer | `src/schema.ts:96`       | layer is absent from declarations | service declared / service absent |                  1 / 1 |

For a single condition, the independence pair is simply false → true; no other
condition needs holding fixed. Fraction and axes false endpoints occur in
`schema keeps defaults and rejects gaps off the grid and bad fractions`, in
`test/unit/layout/relation-hints.test.ts`. They assert parse failure for each
bad hint. Fraction's true endpoint is `dagre: required relations hold on the
returned map`, in `test/unit/layout/relation-layout.test.ts`; axes' true endpoint
is `check measures each relation kind on the drawn boxes`, in the first file.
The positive tests successfully parse their hints before checking geometry.
Both layer endpoints occur in `layer names are map-owned identifiers and
undeclared layers are rejected`, in `test/unit/format3.test.ts`: a source map
with one service node is accepted with its declaration and refused without it.
The layer callback is shared by source and resolved schemas. Separate precise-path
assertions exercise undeclared lane and concept layers as well.

These are existing execution witnesses, not a claim that every callback has an
isolated property test. In particular, default fraction and axes values bypass
their refinement callbacks; accepting defaults alone does not witness the true
callback result. The generator selects explicitly supplied, otherwise valid
fraction and axes inputs for pairs. It excludes `[1, 65]` and empty axes from
positive pair endpoints even though the callbacks themselves return true.

## Boundary observations and limits

The traced callbacks see 14 distinct fraction observations, 15 axes observations
and 6,230 layer observations, attributed to tests. Counts deduplicate test name,
decision, result and input; they are not invocation counts or counts of tests.
There are 6,259 attributed observations and 195 excluded module-setup observations.
All three undeclared-layer collection fields occur with a true rejection decision.

| Callback input partition                | Distinct attributed observations |
| --------------------------------------- | -------------------------------: |
| Fraction numerator equals denominator   |                                1 |
| Fraction numerator exceeds denominator  |                                0 |
| Denominator equals maximum 64           |                                0 |
| Denominator exceeds maximum by one (65) |                                1 |
| Numerator equals zero                   |                                0 |
| Empty axes                              |                                1 |
| More than two axes                      |                                0 |
| Duplicate axes                          |                                1 |
| Only x / only y                         |                            4 / 5 |

The table concerns callback inputs, not all schema inputs: invalid types can
prevent a callback running. Zod can also run a callback after another check
fails. `[1, 65]` passes fraction order but the denominator bound rejects the
hint; empty axes pass uniqueness but the minimum length rejects the hint.
Thus Boolean outcomes cannot stand in for a boundary or public-result oracle.

The source inventory finds only these two `z.refine` callbacks and the shared
`z.superRefine(checkLayers)` callback. Built-in Zod checks, including gap range
and grid membership, integer/tuple checks, lengths, positivity, URL validation
and strict objects, are declarative validation rules. Their internal conjunctions
are not application source conditions and are excluded from this MC/DC count.
The ternary choosing a numeric concept path is message/path construction and is
also excluded. Semantic-reference decisions are measured separately in
[the reference audit](mcdc-references.md); schema selection in `schema/level.ts`
is not a refinement and is outside this report. No whole-schema percentage is
claimed.

The missing boundary inputs justify a provisional follow-up using fast-check over
fractions and axis collections, comparing public parse outcomes with the stated
bounds and uniqueness rules. Retain useful exact default-value assertions.
Apply MC/DC when a follow-up introduces a compound application condition.
This is not a production bug, test rewrite, threshold proposal or completed
research recommendation; mutation groups, cheaper mutation modes and interactions
remain unfinished.

## Method and reproduction

The Vite transform below replaces each predicate in memory and records its
original result plus plain-data inputs. It returns the original Boolean value;
no production file is edited. A source-text occurrence check makes it fail if the
predicate changes. Both fast and slow related suites run with the instrumented
configuration. The generator rechecks every observed result independently and
uses Z3 5.4.2 to enumerate the false/true pairs. It hashes the root schema, all
seven schema modules and all 220 unit-test files (228 hashes).

Save the next two blocks under `.cache/test-strength/mcdc-schema/` as
`trace.config.mjs` and `generate.py`. From the repository root:

```sh
mkdir -p .cache/test-strength/mcdc-schema
python3 -m venv /tmp/concept-map-209-mcdc-venv
/tmp/concept-map-209-mcdc-venv/bin/pip install z3-solver==5.4.2.0
: > .cache/test-strength/mcdc-schema/trace.jsonl
npx vitest related src/schema.ts src/schema/hints.ts --run \
  --config .cache/test-strength/mcdc-schema/trace.config.mjs
/tmp/concept-map-209-mcdc-venv/bin/python \
  .cache/test-strength/mcdc-schema/generate.py
python3 .cache/test-strength/schema-colour-url/summarize.py
python3 .cache/test-strength/composition/summarize.py
npm run typecheck
npm run lint
npx vitest related src/schema.ts src/schema/hints.ts --run
UNIT_TEST_BUDGET_SECONDS=60 npm run verify
```

### In-memory trace configuration

```javascript
import { defineConfig } from "vitest/config";
import path from "node:path";
const output = path.resolve(".cache/test-strength/mcdc-schema/trace.jsonl");
export default defineConfig({
  plugins: [
    {
      name: "observe-schema-refinements",
      enforce: "pre",
      transform(code, id) {
        const decisions = id.endsWith("/src/schema/hints.ts")
          ? [
              ["fraction", "k < n", "{k,n}"],
              ["axes", "new Set(axes).size === axes.length", "{axes}"],
            ]
          : id.endsWith("/src/schema.ts")
            ? [
                [
                  "layer",
                  "!Object.hasOwn(map.layers, item.layer)",
                  "{field, layer:item.layer, declared:Object.keys(map.layers)}",
                ],
              ]
            : [];
        if (!decisions.length) return;
        for (const [name, needle, input] of decisions) {
          if (code.split(needle).length !== 2)
            throw Error("Review source: " + name);
          code = code.replace(
            needle,
            `observe(${JSON.stringify(name)}, (${needle}), ${input})`,
          );
        }
        return {
          code:
            `import { appendFileSync as traceWrite } from 'node:fs';
import { expect as traceExpect } from 'vitest';
const traceSeen = new Set();
function observe(decision, result, input) {
 const test = traceExpect.getState().currentTestName?.replace(/ \\(with seed=-?\\d+\\)$/, '') ?? null;
 const row = {test,decision,result,input}; const key = JSON.stringify(row);
 if (!traceSeen.has(key)) { traceSeen.add(key); traceWrite(${JSON.stringify(output)},key+'\\n'); }
 return result;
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

### Pair generator

```python
import hashlib,itertools,json,pathlib,z3
p=pathlib.Path('.cache/test-strength/mcdc-schema')
raw=[json.loads(x) for x in p.joinpath('trace.jsonl').read_text().splitlines()]
unique={json.dumps(x,sort_keys=True):x for x in raw}
rows=[unique[k] for k in sorted(unique) if unique[k]['test']]
reports=[]
for name in ['fraction','axes','layer']:
 selected=[r for r in rows if r['decision']==name]
 assert selected
 for r in selected:
  v=r['input']
  expected=v['k']<v['n'] if name=='fraction' else len(set(v['axes']))==len(v['axes']) if name=='axes' else v['layer'] not in v['declared']
  assert r['result']==expected
 a,b=z3.Bools('a b'); s=z3.Solver(); s.add(a!=b)
 pairs=[]
 while s.check()==z3.sat:
  m=s.model(); pair=[z3.is_true(m.eval(x)) for x in [a,b]]
  if pair==[False,True]: pairs.append(pair)
  s.add(z3.Or(a!=pair[0],b!=pair[1]))
 preferred='schema keeps defaults and rejects gaps off the grid and bad fractions' if name!='layer' else 'layer names are map-owned identifiers and undeclared layers are rejected'
 endpoints=[]
 for value in [False,True]:
  matches=[r for r in selected if r['result']==value]
  if name=='fraction': matches=[r for r in matches if 1<=r['input']['k'] and 2<=r['input']['n']<=64]
  if name=='axes': matches=[r for r in matches if 1<=len(r['input']['axes'])<=2]
  if name!='layer' and value: preferred='dagre: required relations hold on the returned map' if name=='fraction' else 'check measures each relation kind on the drawn boxes'
  if name=='layer': matches=[r for r in matches if r['input']['field']=='nodes' and r['input']['layer']=='service']
  local=[r for r in matches if r['test']==preferred]
  endpoints.append((local or matches)[0] if matches else None)
 reports.append(dict(decision=name,conditions=1,possible_pairs=pairs,present=all(endpoints),witnesses=endpoints,observations=len(selected),inputs=[json.loads(x) for x in sorted(set(json.dumps(r['input'],sort_keys=True) for r in selected))]))
fractions=[r['input'] for r in rows if r['decision']=='fraction']
axes=[r['input']['axes'] for r in rows if r['decision']=='axes']
boundaries={
 'fraction_equal':sum(v['k']==v['n'] for v in fractions),
 'fraction_greater':sum(v['k']>v['n'] for v in fractions),
 'fraction_n64':sum(v['n']==64 for v in fractions),
 'fraction_n65':sum(v['n']==65 for v in fractions),
 'fraction_k0':sum(v['k']==0 for v in fractions),
 'axes_empty':sum(len(v)==0 for v in axes),
 'axes_over2':sum(len(v)>2 for v in axes),
 'axes_duplicate':sum(len(set(v))!=len(v) for v in axes),
 'axes_single_x':sum(v==['x'] for v in axes),
 'axes_single_y':sum(v==['y'] for v in axes),
 'layer_fields':sorted(set(r['input']['field'] for r in rows if r['decision']=='layer' and r['result'])),
}
files=['src/schema.ts',*sorted(str(f) for f in pathlib.Path('src/schema').glob('*.ts')),*sorted(str(f) for f in pathlib.Path('test/unit').rglob('*.test.ts'))]
hashes={f:hashlib.sha256(pathlib.Path(f).read_bytes()).hexdigest() for f in files}
p.joinpath('source-test-hashes.json').write_text(json.dumps(hashes,indent=2)+'\n')
result=dict(solver=z3.get_version_string(),decisions=3,compound_decisions=0,conditions=3,pairs_present=sum(r['present'] for r in reports),pairs_missing=sum(not r['present'] for r in reports),attributed_distinct_observations=len(rows),unattributed_distinct_observations=sum(not x['test'] for x in unique.values()),boundaries=boundaries,reports=reports)
p.joinpath('pairs.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({k:v for k,v in result.items() if k!='reports'},indent=2))
for r in reports: print(r['decision'],r['observations'],[(w['test'],w['input'],w['result']) if w else None for w in r['witnesses']])
print('hashes',len(hashes))
```

## Validation

The instrumented related suite passed all 1,193 tests / 113 files (34.83 seconds).
The replay (42.88 seconds, concurrent with fast related checks) reproduced counts,
input inventories, solver vectors and hashes. Replaying the report-extracted
scripts passed the same 1,193 tests (34.64 seconds), reproducing the complete
pair report, selected witnesses and all 228 hashes exactly.

Typecheck, lint and all 1,009 fast related tests / 106 files passed (16.95 seconds).
Full `npm run verify` passed in iteration 9, including 1,733 fast tests in
13.7 seconds with the explicit 60-second budget. Both mutation recounts are
unchanged, with source hashes still matching: schema/colour/URL 229 killed and
22 survived; composition 286 killed, 44 survived and seven uncovered.
Prettier, local evidence links, the 500-line evidence limit and `git diff --check`
passed. Raw traces, hashes, pairs and logs stay in the ignored cache. No source,
test, threshold or drawing changes; no sketch scorer, pictures or browser tests.
The overall research is incomplete.
