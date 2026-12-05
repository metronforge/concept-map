# MC/DC: preserving honoured preferences

Fresh audit of the five-condition filter inside `honoured()` in
`src/layout/sketch-preferences.ts:15`, used by `losesPreferences()`.
Before this iteration: zero documented preference-filter decisions or pairs;
three other decision reports existed. Fresh mutation coverage remains two of
four groups, with 73 undetected mutants reviewed by hand.

## Decision and feasible pairs

The filter includes a verdict path when `P && K && H && O && D`:

| Flag | Condition                                                  | Unique-cause pair (P K H O D) | Existing tests |
| ---- | ---------------------------------------------------------- | ----------------------------- | -------------- |
| P    | Strength is preferred                                      | 01111 / 11111                 | Missing        |
| K    | Kind is sameRank, relation, align, between or equalSpacing | 10111 / 11111                 | Missing        |
| H    | Geometry verdict holds strictly true                       | 11011 / 11111                 | Present        |
| O    | Verdict has a path property                                | None under producer contract  | Infeasible     |
| D    | Path is not undefined                                      | None under producer contract  | Infeasible     |

Z3 5.4.2 enumerates one unordered unique-cause pair for each of P, K and H.
**One of three feasible condition obligations is present; two are missing.**
This is a filter-decision audit, not MC/DC for the `.some()` collection
comparison, the checker producing the facts, or the overall selection pipeline.
Pairs refer to the filter's Boolean outcome, not proof that an assertion detects
every downstream loss. No source-condition percentage including infeasible
conditions is claimed.

The path restrictions come from source inspection, not just the observed vectors:
`statedHints()` in `src/layout/hints.ts` assigns every hint a string
`layout.hints[index]` path after spreading its input. Every branch of
`checkHints()` in `src/layout/stages/hints.ts` retains it, including pin and
relation verdict helpers; `statedRelationVerdict()` in
`src/layout/stages/relation-check.ts` spreads the hint in both return branches.
The observer also asserts both path conditions and the path grammar on every
record. Arbitrarily fabricated checker outputs are outside this count.

## Existing calls

The complete related suite, including slow tests, passed 758 cases in 57 files
in 31.88 seconds. It produced 298 attributed filter calls, zero unattributed
calls and three distinct logical vectors out of eight with O and D fixed true:

| P K H O D | Outcome | Observed kinds     |
| --------- | ------- | ------------------ |
| 10011     | Exclude | pin                |
| 11011     | Exclude | relation, sameRank |
| 11111     | Include | relation           |

Both H witnesses occur in the existing test
`dagre/down/undefined/true: sketch selection keeps the preferences the drawing honours`
in `test/unit/layout/relation-sketch.test.ts`. The observer records a false and
a true relation verdict at `layout.hints[2]`. That test asserts the relation
holds on the returned drawing, beyond merely executing the filter.

No recorded call has P false. K false occurs only together with H false, so
those calls cannot establish K's independent effect. Feasible missing inputs
are an honoured required relation for P and an honoured preferred side hint
for K, each compared with an honoured preferred relation. These are suggested
input partitions for a follow-up, not new tests or a claim that the complete
pipeline should accept a broken required relation.

## Relation to surviving mutants

The fresh [composition baseline](composition.md) reviewed nine undetected
mutants in this module: eight untested branches and one equivalent mutant.
The missing P pair agrees with survivor 328 (strength gate removed). The
missing K pair agrees with 326 (strength/kind gate removed); 327 changes that
conjunction to OR and is also not independently exercised. Thus at least three
survivors support a focused follow-up on exclusion by strength and kind.
The path invariant explains equivalent survivor 335 (defined-path guard removed).

The H pair does not cover all protected kinds or collection effects. Only
`relation` appears with H true. Survivors 312, 314, 315 and 316 remove sameRank,
align, between and equalSpacing from the protected set. Survivor 338 inserts
a sentinel in the excluded branch and needs an isolated newly honoured
preference transition. These findings support fast-check properties over kind,
strength and before/after satisfaction, alongside MC/DC for compound gates.
The existing handwritten probes distinguish the eight non-equivalent mutants;
no new production defect was found. This report neither rewrites tests nor
sets a threshold. The full recommendation awaits the remaining research.

## Reproduction

Run from the repository root. Raw traces, solver vectors, witness records,
224 source/test hashes, baseline counts and validation logs stay in
`.cache/test-strength/mcdc-preferences/`. The generator uses the virtual
environment outside the repository created for the URL audit. To recreate it:

```sh
python -m venv /tmp/concept-map-209-mcdc-venv
/tmp/concept-map-209-mcdc-venv/bin/pip install z3-solver==5.4.2.0
mkdir -p .cache/test-strength/mcdc-preferences
```

Save as `.cache/test-strength/mcdc-preferences/trace.config.mjs`:

```javascript
import { defineConfig } from "vitest/config";
import path from "node:path";
const output = path.resolve(
  ".cache/test-strength/mcdc-preferences/trace.jsonl",
);
const needle = `c.strength === "preferred" &&
      kinds.has(c.kind) &&
      c.holds === true &&
      "path" in c &&
      c.path !== undefined
        ? [c.path]
        : []`;
export default defineConfig({
  plugins: [
    {
      name: "observe-preferences",
      enforce: "pre",
      transform(code, id) {
        if (!id.endsWith("/src/layout/sketch-preferences.ts")) return;
        if (code.split(needle).length !== 2)
          throw Error("Review decision source");
        return {
          code:
            `import { appendFileSync as traceWrite } from 'node:fs';
import { expect as traceExpect } from 'vitest';\n` +
            code.replace(
              needle,
              `(() => {
      const vector = Array(5).fill(undefined);
      const read = (i, value) => { vector[i] = value; return value; };
      const result = read(0, c.strength === "preferred") &&
        read(1, kinds.has(c.kind)) && read(2, c.holds === true) &&
        read(3, "path" in c) && read(4, c.path !== undefined);
      const evaluated = vector.map(x => x !== undefined);
      const facts = [c.strength === "preferred", kinds.has(c.kind),
        c.holds === true, "path" in c, c.path !== undefined];
      traceWrite(${JSON.stringify(output)}, JSON.stringify({
        test: traceExpect.getState().currentTestName,
        vector: facts, evaluated, result, kind: c.kind, path: c.path
      }) + '\\n');
      return result ? [c.path] : [];
    })()`,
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

Save as `.cache/test-strength/mcdc-preferences/generate.py`:

```python
import hashlib,itertools,json,pathlib,re,z3
p=pathlib.Path('.cache/test-strength/mcdc-preferences')
all_rows=[json.loads(s) for s in p.joinpath('trace.jsonl').read_text().splitlines()]
rows=[dict(x,test=re.sub(r' \(with seed=-?\d+\)$','',x['test'])) for x in all_rows if x.get('test')]
assert rows
assert all(all(x['vector'])==x['result'] for x in rows)
assert all(x['evaluated']==[True,*[all(x['vector'][:i]) for i in range(1,5)]] for x in rows)
assert all(x['vector'][3:] == [True,True] and re.fullmatch(r'layout.hints\[\d+\]',x['path']) for x in rows)
vectors={tuple(x['vector']) for x in rows}
results=[]
for i,name in enumerate(['P','K','H','O','D']):
    a=z3.Bools('p k h o d'); b=z3.Bools('p2 k2 h2 o2 d2')
    solver=z3.Solver()
    solver.add(a[i]!=b[i],z3.And(*a)!=z3.And(*b))
    solver.add(*[a[j]==b[j] for j in range(5) if j!=i])
    # statedHints assigns a string path; every checkHints branch spreads it.
    solver.add(a[3],a[4],b[3],b[4])
    generated=[]
    while solver.check()==z3.sat:
        m=solver.model()
        v=[z3.is_true(m.eval(x,model_completion=True)) for x in [*a,*b]]
        generated.append([v[:5],v[5:]])
        solver.add(z3.Or(*[x!=val for x,val in zip([*a,*b],v)]))
    observed=[]
    for x,y in itertools.combinations(sorted(vectors),2):
        if all(x)!=all(y) and [j for j in range(5) if x[j]!=y[j]]==[i]:
            observed.append([x,y])
    witnesses=[]
    if observed:
        for v in observed[0]:
            witnesses.append(next(x for x in rows if tuple(x['vector'])==v and x['test']=='dagre/down/undefined/true: sketch selection keeps the preferences the drawing honours'))
    results.append(dict(condition=name,feasible_pairs=sorted(generated),existing_pairs=observed,witnesses=witnesses))
files=['src/layout/sketch-preferences.ts','src/layout/hints.ts','src/layout/stages/hints.ts','src/layout/stages/relation-check.ts',*sorted(str(f) for f in pathlib.Path('test/unit').rglob('*.test.ts'))]
hashes={f:hashlib.sha256(pathlib.Path(f).read_bytes()).hexdigest() for f in files}
p.joinpath('source-test-hashes.json').write_text(json.dumps(hashes,indent=2)+'\n')
result=dict(solver=z3.get_version_string(),calls=len(rows),unattributed_calls=len(all_rows)-len(rows),observed_vectors=len(vectors),source_conditions=5,feasible_conditions=sum(bool(x['feasible_pairs']) for x in results),pairs_present=sum(bool(x['existing_pairs']) for x in results),pairs_missing=sum(bool(x['feasible_pairs']) and not x['existing_pairs'] for x in results),conditions_report=results,vectors=[dict(vector=v,result=all(v),kinds=sorted(set(x['kind'] for x in rows if tuple(x['vector'])==v)),tests=sorted(set(x['test'] for x in rows if tuple(x['vector'])==v))) for v in sorted(vectors)])
p.joinpath('pairs.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({k:v for k,v in result.items() if k not in ['vectors','conditions_report']},indent=2))
for x in results:
    print(x['condition'],len(x['feasible_pairs'])//2,len(x['existing_pairs']),json.dumps(x['witnesses']))
for x in result['vectors']:
    print(x['vector'],x['kinds'],len(x['tests']),x['tests'][:2])
```

Run:

```sh
rm -f .cache/test-strength/mcdc-preferences/trace.jsonl
npx vitest related src/layout/sketch-preferences.ts --run --config .cache/test-strength/mcdc-preferences/trace.config.mjs
/tmp/concept-map-209-mcdc-venv/bin/python .cache/test-strength/mcdc-preferences/generate.py
npx vitest related src/layout/sketch-preferences.ts --run
npm run typecheck
npm run lint
```

The Vite plugin transforms only the in-memory module; it checks that its exact
source fragment occurs once. Reads preserve the original condition order and
short circuit. The observer evaluates skipped pure field checks afterwards to
record total logical facts; `evaluated` retains which reads the original
expression reached. The generator validates every outcome and evaluation mask.
No production source or test file is edited. It enumerates both orientations
of solver pairs and reports them as unordered pairs above.

## Validation

Type check, lint and the uninstrumented fast related suite passed: 604 tests
in 52 files, 6.05 seconds. The repeated instrumented run reproduced the calls,
vectors, pair inventories, fixed test witnesses and all 224 hashes exactly.
Scripts extracted from this report repeated those results (758 tests, 31.84
seconds). Both fresh mutation-group recounts and the preceding safety audit are
unchanged.
Formatting and `git diff --check` passed. Iteration 4 does not require full
`npm run verify`; the previous iteration ran it successfully. No sketch scorer,
picture or browser test is affected by this research-only documentation change.
The overall task remains unfinished; no DONE or final recommendation is written.
