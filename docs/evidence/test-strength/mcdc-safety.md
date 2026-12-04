# MC/DC: joint drawing safety

Partial audit measured on 4 December 2026. Before this experiment, no fresh
`safeDrawing()` independence pairs were documented. Existing tests demonstrate
**three of three outer-condition independence obligations; none is missing**.
This adds one decision audit. Fresh mutation coverage remains two of four
groups, with 73 undetected mutants reviewed by hand. No tests are rewritten.

## Decision and scope

`src/layout/joint-safety.ts:45` accepts a candidate when **H && C && D**:

| Flag | Meaning                                                                  |
| ---- | ------------------------------------------------------------------------ |
| H    | No required constraint in the candidate report has a falsy `holds` value |
| C    | Candidate crossings are no greater than baseline crossings               |
| D    | No new routing-defect identities appear against the baseline             |

The unit is an outer predicate. The `some()` callback's strength/holds decision,
iteration over constraints, report internals, contact identity construction,
custom measurement inputs and the raw/refined composition in `safeJointSketch`
are outside these three obligations. H rejects both false and unknown required
verdicts. D compares identities, rather than just total contact counts.

Z3 enumerates one unordered independence pair per predicate. A pair changes
only that predicate and the result, holding the others fixed. This is
unique-cause independence over total logical facts. The observer preserves
short-circuit evaluation for the returned result, records which operands ran,
and then computes skipped facts for the audit using the pure checker functions.
Skipped operands are not claimed evaluated in the production decision. Every
target operand is reached at both endpoints of its listed pair.

## Existing tests

Vectors are ordered **H C D**; 1 is true. All witnesses are direct tests in
`test/unit/layout/joint-safety.test.ts`. Each uses the same parsed fixture;
the common accepting endpoint is “accepts an unchanged drawing with existing
hard contacts” (declaration at line 67), which asserts acceptance at line 73.

| Condition | Reject → accept | Rejecting test declaration                                                    | Existing / possible pairs |
| --------- | --------------- | ----------------------------------------------------------------------------- | ------------------------: |
| H         | 011 → 111       | Line 103: checks required pins independently of contact counts (required row) |                     1 / 1 |
| C         | 101 → 111       | Line 137: rejects a new crossing without any new hard contacts                |                     1 / 1 |
| D         | 110 → 111       | Line 77: does not trade one hard contact for another with the same total      |                     1 / 1 |

The required-pin case makes the existing drawing miss a stated pin, while the
preferred-pin row remains accepted. The crossing case checks zero hard contacts
in both drawings, then changes the crossing count from zero to one. The contact
case explicitly checks one hard contact in each drawing but moves its identity.
These assertions exercise observable acceptance, beyond merely executing code.
The pairs need not use identical map inputs: their other two predicate values
are identical, as verified by the trace.

The [composition mutation baseline](composition.md) independently found
30 killed and one surviving mutant in this module (96.77%, no timeouts or
uncovered mutants). The measured module source is still byte-for-byte identical.
The survivor, 112 at line 42, drops the baseline measurement options. Its manual
classification is an untested input branch: custom measurements are not isolated
on baseline-only contact detection. Complete outer-condition pairs therefore
leave this input partition untested. They do not establish complete MC/DC of
the module, nor prove the report or defect comparison correct.

## Measurement

The instrumented related run includes both fast and slow suites: **786 tests
in 59 files passed in 35.03 seconds**. It observed 151 attributed calls, no
unattributed calls and four of eight logical vectors: 011, 101, 110 and 111.
The other four combinations are unnecessary for these outer independence pairs;
no claim is made about their geometric feasibility. Z3 generates Boolean pairs,
and the traced drawing tests establish feasibility for the witnesses used here.
All results agree with H && C && D, and evaluation masks agree with its
short-circuit order. Source and all 220 unit-test file hashes are recorded.

No new production bug was found. A provisional follow-up is to preserve these
acceptance cases while adding fast-check measurement-partition properties for
the surviving mutant, with MC/DC for any compound guards changed in that work.
No new outer-condition example is indicated by this audit. Final prioritization
awaits the other mutation groups and decisions.

## Reproduce

Use locked Node dependencies and the external Z3 environment from the
[URL audit](mcdc.md). Raw reports and scripts stay in the ignored cache.

```sh
npm run build
mkdir -p .cache/test-strength/mcdc-safety
```

Save as `.cache/test-strength/mcdc-safety/trace.config.mjs`:

```js
import { defineConfig } from "vitest/config";
import path from "node:path";
const output = path.resolve(".cache/test-strength/mcdc-safety/trace.jsonl");
const needle = `return (
    !report.constraints.some((c) => c.strength === "required" && !c.holds) &&
    report.crossings.count <=
      check(source, before, beforeOptions).crossings.count &&
    !newRoutingDefects(source, before, after, beforeOptions, afterOptions)
      .length
  );`;
export default defineConfig({
  plugins: [
    {
      name: "observe-safety",
      enforce: "pre",
      transform(code, id) {
        if (!id.endsWith("/src/layout/joint-safety.ts")) return;
        if (code.split(needle).length !== 2)
          throw Error("Review decision source");
        return {
          code:
            `import { appendFileSync as traceWrite } from 'node:fs';
import { expect as traceExpect } from 'vitest';\n` +
            code.replace(
              needle,
              `const vector = Array(3).fill(undefined);
  const read = (i, value) => { vector[i] = value; return value; };
  const result = (
    read(0, !report.constraints.some((c) => c.strength === "required" && !c.holds)) &&
    read(1, report.crossings.count <= check(source, before, beforeOptions).crossings.count) &&
    read(2, !newRoutingDefects(source, before, after, beforeOptions, afterOptions).length)
  );
  const evaluated = vector.map((x) => x !== undefined);
  if (vector[1] === undefined)
    vector[1] = report.crossings.count <= check(source, before, beforeOptions).crossings.count;
  if (vector[2] === undefined)
    vector[2] = !newRoutingDefects(source, before, after, beforeOptions, afterOptions).length;
  traceWrite(${JSON.stringify(output)}, JSON.stringify({
    test: traceExpect.getState().currentTestName, vector, evaluated, result
  }) + '\\n');
  return result;`,
            ),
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

Save as `.cache/test-strength/mcdc-safety/generate.py`:

```python
import hashlib,itertools,json,pathlib,re,z3
p=pathlib.Path('.cache/test-strength/mcdc-safety')
all_rows=[json.loads(s) for s in p.joinpath('trace.jsonl').read_text().splitlines()]
rows=[dict(x,test=re.sub(r' \(with seed=-?\d+\)$','',x['test'])) for x in all_rows if x.get('test')]
def decision(v):
    return all(v)
assert all(decision(x['vector'])==x['result'] for x in rows)
assert all(x['evaluated']==[True, x['vector'][0], x['vector'][0] and x['vector'][1]] for x in rows)
vectors={tuple(x['vector']) for x in rows}
results=[]
for i,name in enumerate(['H','C','D']):
    a=z3.Bools('h c d'); b=z3.Bools('h2 c2 d2')
    def expr(v):
        return z3.And(*v)
    solver=z3.Solver()
    solver.add(a[i]!=b[i],expr(a)!=expr(b))
    solver.add(*[a[j]==b[j] for j in range(3) if j!=i])
    generated=[]
    while solver.check()==z3.sat:
        m=solver.model()
        v=[z3.is_true(m.eval(x,model_completion=True)) for x in [*a,*b]]
        generated.append([v[:3],v[3:]])
        solver.add(z3.Or(*[x!=val for x,val in zip([*a,*b],v)]))
    observed=[]
    for x,y in itertools.combinations(sorted(vectors),2):
        if decision(x)!=decision(y) and [j for j in range(3) if x[j]!=y[j]]==[i]:
            observed.append([x,y])
    representative=[]
    if observed:
        for v in observed[0]:
            preferred = {
                (False,True,True): 'checks required pins independently of contact counts',
                (True,False,True): 'rejects a new crossing without any new hard contacts',
                (True,True,False): 'does not trade one hard contact for another with the same total',
                (True,True,True): 'accepts an unchanged drawing with existing hard contacts',
            }
            representative.append(next(x for x in rows if tuple(x['vector'])==v and x['test']==preferred[tuple(v)]))
    results.append(dict(condition=name,solver_pairs=len(generated)//2,existing_vector_pairs=len(observed),representative=representative,feasible_pairs=generated))
files=['src/layout/joint-safety.ts',*sorted(str(f) for f in pathlib.Path('test/unit').rglob('*.test.ts'))]
hashes={f:hashlib.sha256(pathlib.Path(f).read_bytes()).hexdigest() for f in files}
p.joinpath('source-test-hashes.json').write_text(json.dumps(hashes,indent=2)+'\n')
result=dict(solver=z3.get_version_string(),calls=len(rows),unattributed_calls=len(all_rows)-len(rows),observed_vectors=len(vectors),possible_vectors=8,conditions=3,pairs_present=sum(bool(x['existing_vector_pairs']) for x in results),pairs_missing=sum(not x['existing_vector_pairs'] for x in results),conditions_report=results,vectors=[dict(vector=v,result=decision(v),tests=sorted(set(x['test'] for x in rows if tuple(x['vector'])==v))) for v in sorted(vectors)])
p.joinpath('pairs.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({k:v for k,v in result.items() if k not in ['vectors','conditions_report']},indent=2))
for x in results:
    print(x['condition'], x['solver_pairs'], x['existing_vector_pairs'],json.dumps(x['representative']))
```

Run:

```sh
rm -f .cache/test-strength/mcdc-safety/trace.jsonl
npx vitest related src/layout/joint-safety.ts --run --config .cache/test-strength/mcdc-safety/trace.config.mjs
/tmp/concept-map-209-mcdc-venv/bin/python .cache/test-strength/mcdc-safety/generate.py
npx vitest related src/layout/joint-safety.ts --run
UNIT_TEST_BUDGET_SECONDS=60 npm run verify
```

`trace.jsonl` records vectors, evaluation masks, outcomes and current test names.
`pairs.json` records solver pairs, existing pairs and direct test witnesses.
`source-test-hashes.json` records 221 source/test hashes. `baseline.json` records
zero prior documented safety decisions or pairs. Property-test seed suffixes
are removed only from the aggregated test names; raw traces retain them.
Repeated runs should compare vectors, pair inventories and hashes separately
from timings and randomized call counts.

## Validation

The uninstrumented fast related run passed 617 tests in 53 files (6.87 seconds).
Scripts extracted from this report reproduced all 151 calls, vectors, pair
inventories, direct witnesses and 221 hashes (786 tests, 33.66 seconds). Both
fresh mutation-group recounts are unchanged.
Full `npm run verify` passed in iteration 3 of this resumed invocation, including
formatting, lint, type check, dependency rules, build, schemas, API, contracts,
size, package checks and demo build. The fast suite passed 1,733 tests in
13.6 seconds with an explicit 60-second budget. `git diff --check` passed.
No sketch scorer, picture or browser test is affected: only research documentation
changes, with no production source, test, threshold or recorded drawing changes.
The overall research remains unfinished.
