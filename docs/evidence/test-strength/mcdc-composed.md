# MC/DC: mixed-hint stage dispatch

Partial audit measured on 4 December 2026. Before this experiment, no fresh
`composed()` independence pairs were documented. Existing tests now demonstrate
**four of five logical-flag independence obligations; one is missing**. This
adds one decision audit, changes no tests and leaves fresh mutation coverage
at two of four groups, with 73 undetected mutants reviewed by hand.

## Decision and counting method

`src/layout/place-with-hints.ts:19` selects composed placement using:

```text
R || (Q && (F || P)) || (P && (S || F))
```

| Flag | Meaning in the measured problem                                          |
| ---- | ------------------------------------------------------------------------ |
| R    | At least one stated relation, align, between or equal-spacing constraint |
| Q    | At least one stated required pin                                         |
| P    | At least one stated preferred pin                                        |
| F    | At least one stated free-arrow hint, either strength                     |
| S    | At least one stated same-rank hint, either strength                      |

The unit is a logical flag: repeated P and F occurrences are coupled. An
independence pair changes one flag and the result while holding the other four
flags fixed. All five flags are measured as total Boolean facts; short-circuited
operand occurrences are not claimed evaluated. These are unique-cause pairs
at flag level, not a source-occurrence MC/DC percentage or a complete masking
MC/DC analysis. Subdecisions in `stated`, `has` and `isStatedRelation` are
outside this count. All 32 presence combinations are logically feasible;
multiple hints can supply different strengths. Feasibility here does not
promise that every resulting geometric problem can be satisfied.

## Existing pairs and the gap

Vectors below are ordered **R Q P F S**, with 0 false and 1 true. Each
listed pair changes the decision from false to true. Paths are relative to
`test/unit/layout/`; the listed lines declare tests, not direct assertions of
this private function. The trace connects actual executions to those tests.

| Flag | Existing vectors | Existing tests (declaration lines)                                                                                            | Unique vector pairs present / possible |
| ---- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------: |
| R    | 00000 → 10000    | `width.test.ts:18` (dagre fitting width); `relation-example.slow.test.ts:17` (dagre stated relations)                         |                                  4 / 7 |
| Q    | 00100 → 01100    | `select-sketch.slow.test.ts:29` (certified distance gain); `hint-composition.slow.test.ts:53` (dagre required pin)            |                                  1 / 3 |
| P    | 00001 → 00101    | `same-rank-public.test.ts:17` (dagre/down required groups); `hint-composition.slow.test.ts:30` (dagre dropped preferred hint) |                                  2 / 5 |
| F    | none             | No pair holds the other flags fixed                                                                                           |                                  0 / 3 |
| S    | 00100 → 00101    | `select-sketch.slow.test.ts:29`; `hint-composition.slow.test.ts:30`                                                           |                                  1 / 1 |

The solver finds three possible unordered F pairs: **01000 ↔ 01010**,
**01001 ↔ 01011**, and **00100 ↔ 00110**. Existing tests reach the false
endpoint of the first and third pairs, but none of these true endpoints.
The free-hint case in `hint-composition.slow.test.ts:53` has both required
and preferred pins: 01100 → 01110 already composes through Q && P. It cannot
show F independently changing dispatch. This is a missing test partition,
not a newly discovered production defect.

The result corroborates the manually reviewed composition mutant 158:
changing the `"free"` selector to an empty string survives. Its existing
classification is an untested branch: required pin plus free without preferred
pins is not isolated. See [the composition baseline](composition.md).
MC/DC and survivor classification identify the same gap here, whereas the
[URL audit](mcdc.md) found a preprocessing gap despite complete final-decision
pairs. Execution pairs alone also do not establish that every assertion would
kill a wrong dispatch; that is why mutation evidence remains separate.

## Measurement and limits

The instrumented related run includes both fast and slow suites: **758 tests
in 57 files passed**, in 32.24 seconds. It observed 706 calls attributed to
running tests, spanning **17 of 32** vectors. Another 55 calls had no current
test name and were excluded from pair counts. The generator asserts every
observed result agrees with the Boolean model. Randomized tests can change
call counts or witnesses across runs; the reproducibility comparison checks
vector sets, pair counts and source/test hashes separately from timing.

Only a Vite transform in an ignored configuration adds the observer. It reads
already computed pure facts, preserves the decision and its returned result,
and writes raw JSON lines. No tracked source, test, weekly mutation config,
threshold, quality band or recorded drawing evidence changes. Provisional
follow-up: add fast-check cases for required-pin/free and preferred-pin/free
combinations with the other triggers absent, checking retained hints and
observable placement outcomes, plus the flag independence pairs. This is not
an authorization to rewrite tests or a final recommendation.

## Reproduce

Use locked Node dependencies and the external Z3 environment from the
[URL audit](mcdc.md). Raw files stay under the ignored cache directory.

```sh
npm run build
mkdir -p .cache/test-strength/mcdc-composed
```

Save as `.cache/test-strength/mcdc-composed/trace.config.mjs`:

```js
import { defineConfig } from "vitest/config";
import fs from "node:fs";
import path from "node:path";
const output = path.resolve(".cache/test-strength/mcdc-composed/trace.jsonl");
const needle = `return (
    has(problem, isStatedRelation) ||
    (requiredPin && (free || preferredPin)) ||
    (preferredPin && (sameRank || free))
  );`;
export default defineConfig({
  plugins: [
    {
      name: "observe-composed",
      enforce: "pre",
      transform(code, id) {
        if (!id.endsWith("/src/layout/place-with-hints.ts")) return;
        if (code.split(needle).length !== 2)
          throw Error("Review decision source");
        return {
          code:
            `import { appendFileSync as traceWrite } from 'node:fs';
import { expect as traceExpect } from 'vitest';\n` +
            code.replace(
              needle,
              `const relation = has(problem, isStatedRelation);
  const result = relation || (requiredPin && (free || preferredPin)) ||
    (preferredPin && (sameRank || free));
  traceWrite(${JSON.stringify(output)}, JSON.stringify({
    test: traceExpect.getState().currentTestName,
    vector: [relation, requiredPin, preferredPin, free, sameRank], result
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

Save as `.cache/test-strength/mcdc-composed/generate.py`:

```python
import hashlib,itertools,json,pathlib,re,z3
p=pathlib.Path('.cache/test-strength/mcdc-composed')
all_rows=[json.loads(s) for s in p.joinpath('trace.jsonl').read_text().splitlines()]
rows=[dict(x,test=re.sub(r' \(with seed=-?\d+\)$','',x['test'])) for x in all_rows if x.get('test')]
def decision(v):
    r,q,k,f,s=v
    return r or (q and (f or k)) or (k and (s or f))
assert all(decision(x['vector'])==x['result'] for x in rows)
vectors={tuple(x['vector']) for x in rows}
results=[]
for i,name in enumerate(['R','Q','P','F','S']):
    a=z3.Bools('r q p f s'); b=z3.Bools('r2 q2 p2 f2 s2')
    def expr(v):
        r,q,k,f,s=v
        return z3.Or(r,z3.And(q,z3.Or(f,k)),z3.And(k,z3.Or(s,f)))
    solver=z3.Solver()
    solver.add(a[i]!=b[i],expr(a)!=expr(b))
    solver.add(*[a[j]==b[j] for j in range(5) if j!=i])
    generated=[]
    while solver.check()==z3.sat:
        m=solver.model()
        v=[z3.is_true(m.eval(x,model_completion=True)) for x in [*a,*b]]
        generated.append([v[:5],v[5:]])
        solver.add(z3.Or(*[x!=val for x,val in zip([*a,*b],v)]))
    observed=[]
    for x,y in itertools.combinations(sorted(vectors),2):
        if decision(x)!=decision(y) and [j for j in range(5) if x[j]!=y[j]]==[i]:
            observed.append([x,y])
    representative=[]
    if observed:
        for v in observed[0]:
            representative.append(next(x for x in rows if tuple(x['vector'])==v))
    results.append(dict(condition=name,solver_pairs=len(generated)//2,existing_vector_pairs=len(observed),representative=representative,feasible_pairs=generated))
files=['src/layout/place-with-hints.ts',*sorted(str(f) for f in pathlib.Path('test/unit').rglob('*.test.ts'))]
hashes={f:hashlib.sha256(pathlib.Path(f).read_bytes()).hexdigest() for f in files}
p.joinpath('source-test-hashes.json').write_text(json.dumps(hashes,indent=2)+'\n')
result=dict(solver=z3.get_version_string(),calls=len(rows),unattributed_calls=len(all_rows)-len(rows),observed_vectors=len(vectors),possible_vectors=32,conditions=5,pairs_present=sum(bool(x['existing_vector_pairs']) for x in results),pairs_missing=sum(not x['existing_vector_pairs'] for x in results),conditions_report=results,vectors=[dict(vector=v,result=decision(v),tests=sorted(set(x['test'] for x in rows if tuple(x['vector'])==v))) for v in sorted(vectors)])
p.joinpath('pairs.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({k:v for k,v in result.items() if k not in ['vectors','conditions_report']},indent=2))
for x in results:
    print(x['condition'], x['solver_pairs'], x['existing_vector_pairs'],json.dumps(x['representative']))
```

Run:

```sh
rm -f .cache/test-strength/mcdc-composed/trace.jsonl
npx vitest related src/layout/place-with-hints.ts --run --config .cache/test-strength/mcdc-composed/trace.config.mjs
/tmp/concept-map-209-mcdc-venv/bin/python .cache/test-strength/mcdc-composed/generate.py
npx vitest related src/layout/place-with-hints.ts --run
```

`trace.jsonl` holds calls, vectors and test names. `pairs.json` holds all solver
pairs, existing vector pairs, representative tests and the observed-vector
inventory, with random seed suffixes removed from test names only.
`source-test-hashes.json` records the dispatch source and all 220
test files. `baseline.json` records zero prior documented dispatch decisions
and pairs. Read the existing literal test inputs alongside the trace when
reviewing the witnesses; the harness does not infer assertion strength.

## Validation

Type check, lint and build passed. The uninstrumented fast related run passed
604 tests in 52 files (5.85 seconds); the instrumented run also includes five
slow files, as required for the audit. The second traced run passed the same
758 tests in 32.40 seconds.
Both runs produced identical vectors, pair inventories and source/test hashes;
property-test seed suffixes differ and remain in the raw traces. Extracting
both scripts from this report and running them again reproduced the vector
set, pair counts, solver vectors and all 221 hashes (758 tests, 32.39 seconds).
Prettier and `git diff --check` passed. No affected sketch scorer, pictures
or browser tests are needed because the drawing implementation is unchanged.
This is iteration 2 of the resumed invocation; full verification is not due,
and the overall research is incomplete.
