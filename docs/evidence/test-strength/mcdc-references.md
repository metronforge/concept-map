# MC/DC: semantic reference validation

Partial audit measured on 5 December 2026 (local time). Before this experiment,
no fresh reference-validation decision report or independence pairs were documented.
This adds **five compound decisions, thirteen condition obligations, twelve with
existing witnesses and one missing**. Mutation coverage remains two of four fresh
groups, with 73 undetected mutants manually reviewed. No source or test changes.

## Decisions and existing witnesses

All decisions are in `src/schema/references.ts`. Conditions appear in source order.
The vectors in the table are total logical facts, with `0` false and `1` true.
A pair differs in only the named condition and changes the decision result.
The trace separately records the actual short-circuit evaluation mask.

| Decision                             | Conditions                                         | Expression       | Existing / obligations |
| ------------------------------------ | -------------------------------------------------- | ---------------- | ---------------------: |
| List fields, line 100                | A: align; B: equalSpacing                          | A or B           |                  2 / 2 |
| Stated dispatch, lines 143–146       | A: relation; B: align; C: between; D: equalSpacing | A or B or C or D |                  4 / 4 |
| Skip side bookkeeping, lines 155–157 | A: not side; B: not required; C: resolved map      | A or B or C      |                  3 / 3 |
| Conflicting sides, line 162          | A: prior side exists; B: prior side differs        | A and B          |                  1 / 2 |
| Unknown reference, lines 175–176     | A: id supplied; B: id absent from collection       | A and B          |                  2 / 2 |

| Decision / condition | Independence pair | Existing test endpoints   |
| -------------------- | ----------------- | ------------------------- |
| list / A             | 00 → 10           | T1 / T1                   |
| list / B             | 00 → 01           | T1 / T2                   |
| dispatch / A         | 0000 → 1000       | T3 / T1                   |
| dispatch / B         | 0000 → 0100       | T3 / T1                   |
| dispatch / C         | 0000 → 0010       | T3 / T1                   |
| dispatch / D         | 0000 → 0001       | T3 / T2                   |
| skip / A             | 000 → 100         | T4 / T5                   |
| skip / B             | 000 → 010         | T4 / T6                   |
| skip / C             | 000 → 001         | T4 / T3                   |
| conflict / A         | 01 → 11           | T4 / T7                   |
| conflict / B         | missing: 10 → 11  | no agreeing repeated side |
| unknown / A          | 01 → 11           | T3 / T1                   |
| unknown / B          | 10 → 11           | T3 / T1                   |

- T1: `references reject unknown and repeated nodes within one hint only`.
- T2: `dagre/down/equalSpacing: rejected hints leave no rows on either axis`.
- T3: `hand geometry keeps conflicting required side hints as metadata`.
- T4: `a claimed required side is checked even without strict layout`.
- T5: `dagre/free edge/39: refuse required sides before relation routing`.
- T6: `dagre: list unsupported preferred sides without changing geometry`.
- T7: `contradictory required sides name both hints before placement`.

The direct reference assertions are in `test/unit/layout/relation-hints.test.ts`;
the required/preferred/resolved side assertions are in `test/unit/layout/side.test.ts`.
The equal-spacing witness is in `test/unit/layout/relation-atomic.test.ts`, and
the free-hint witness is in `test/unit/layout/relation-required-contracts.test.ts`.
These are execution witnesses inside existing tests. Some assertions concern a
later layout result rather than the isolated decision; MC/DC alone does not
establish that every reference position has an effective rejection oracle.

## Missing pair and limits

The missing endpoint is a second required side for the same edge/end that
agrees with the first: conflict facts `10`. Existing tests reach only a first
side (`01`, evaluated `0-`) or a disagreeing repeated side (`11`). This
corroborates reference mutant 242 in [the manual survivor review](mutation.md):
replacing the conflict condition with `true` survives. Replaying the existing distinguishing
probe confirms that the original code accepts agreeing sides. This audit
finds no new production bug and adds no test or threshold.

Conversely, align and equal-spacing dispatch have complete Boolean pairs even
though their unknown-node partitions have surviving mutants. A positive hint
can exercise dispatch without testing rejection of a bad node at every field.
The final follow-up recommendation should pair fast-check properties over those
positions with the missing agreeing-side condition pair, as the author requires.

Scope is the five compound Boolean decisions, not every branch in this module.
Scenario fallback chains, optional chaining, the collection-type ternary,
duplicate detection, message formatting and collection transitions are excluded.
No whole-function percentage or complete source-occurrence coverage is claimed.

## Method and reproduction

The Vite transform below instruments source in memory; tracked files are never
edited. It evaluates predicates on plain schema data to record total facts, and
uses the same short-circuit order for the decision and its evaluation mask.
The tested condition must be evaluated at both pair endpoints. For a missing
prior side, the extended second fact is `previous?.side !== hint.side` (true
for a schema-valid side); the original property access is still skipped.
This is a logical extension for unique-cause pairs, not a claim that JavaScript
evaluates a missing object's property. Unknown membership for an omitted id is
also recorded separately from its skipped evaluation. No getters or callbacks
are introduced into input data.

Z3 5.4.2 enumerates unique-cause pairs. Kind predicates are mutually exclusive;
conflict vectors with no prior side and a false difference fact are excluded.
Other predicates are not artificially constrained. The generator checks every
observed decision and evaluation mask against its logical expression, and every
fact vector against these feasibility constraints. It excludes two distinct
module-setup observations without test attribution. Counts are deduplicated by
test, decision, vector, facts and result, not invocation counts.

First trace: 758 tests / 57 files, 32.32 seconds. It records 1,629 distinct
attributed observations and two excluded setup observations. The replay (33.00 seconds) matched all observations, witnesses and 222
source/test hashes exactly. A replay from the report-extracted scripts also
matched (31.77 seconds). The hashes cover the validator, hint schema and all 220 unit-test files. The fast related
suite runs separately without instrumentation; browser tests remain for CI.
No drawing changes, so no sketch scorer or pictures are needed.

Save the following two blocks as `trace.config.mjs` and `generate.py` under
`.cache/test-strength/mcdc-references/`. From the repository root:

```sh
mkdir -p .cache/test-strength/mcdc-references
python3 -m venv /tmp/concept-map-209-mcdc-venv
/tmp/concept-map-209-mcdc-venv/bin/pip install z3-solver==5.4.2.0
rm -f .cache/test-strength/mcdc-references/trace.jsonl
npx vitest related src/schema/references.ts --run \
  --config .cache/test-strength/mcdc-references/trace.config.mjs
/tmp/concept-map-209-mcdc-venv/bin/python \
  .cache/test-strength/mcdc-references/generate.py
python3 .cache/test-strength/schema-colour-url/summarize.py
python3 .cache/test-strength/composition/summarize.py
npm run typecheck
npm run lint
npx vitest related src/schema/references.ts --run
```

The pinned Python package reports Z3 5.4.2.
Raw traces, pairs, hashes, baseline counts and verification logs remain in the
ignored cache. Mutation recounts remain 229 killed / 22 survived for
schema/colour/URL and 286 killed / 44 survived / seven uncovered for composition.

### In-memory trace configuration

```javascript
import { defineConfig } from "vitest/config";
import path from "node:path";
const output = path.resolve(".cache/test-strength/mcdc-references/trace.jsonl");
export default defineConfig({
  plugins: [
    {
      name: "observe-reference-decisions",
      enforce: "pre",
      transform(code, id) {
        if (!id.endsWith("/src/schema/references.ts")) return;
        const decisions = [
          [
            "list",
            'hint.kind === "align" || hint.kind === "equalSpacing"',
            ['hint.kind === "align"', 'hint.kind === "equalSpacing"'],
            "or",
          ],
          [
            "dispatch",
            'hint.kind === "relation" ||\n      hint.kind === "align" ||\n      hint.kind === "between" ||\n      hint.kind === "equalSpacing"',
            [
              'hint.kind === "relation"',
              'hint.kind === "align"',
              'hint.kind === "between"',
              'hint.kind === "equalSpacing"',
            ],
            "or",
          ],
          [
            "skip",
            'hint.kind !== "side" ||\n        hint.strength !== "required" ||\n        "viewBox" in map',
            [
              'hint.kind !== "side"',
              'hint.strength !== "required"',
              '"viewBox" in map',
            ],
            "or",
          ],
          [
            "conflict",
            "previous && previous.side !== hint.side",
            ["!!previous", "previous?.side !== hint.side"],
            "and",
          ],
          [
            "unknown",
            "id !== undefined &&\n      !(Array.isArray(values) ? values.includes(id) : Object.hasOwn(values, id))",
            [
              "id !== undefined",
              "!(Array.isArray(values) ? values.includes(id) : Object.hasOwn(values, id))",
            ],
            "and",
          ],
        ];
        for (const [name, needle, facts, op] of decisions) {
          if (code.split(needle).length !== 2)
            throw Error("Review source: " + name);
          const operands = facts.map((x) => `() => (${x})`).join(",");
          code = code.replace(
            needle,
            `observe(${JSON.stringify(name)}, [${operands}], [${facts.join(",")}], ${JSON.stringify(op)})`,
          );
        }
        return {
          code:
            `import { appendFileSync as traceWrite } from 'node:fs';
import { expect as traceExpect } from 'vitest';
const traceSeen = new Set();
function observe(decision, operands, facts, op) {
  const vector = operands.map(() => null);
  let result = op === 'and';
  for (let i = 0; i < operands.length; i++) {
    vector[i] = !!operands[i](); result = vector[i];
    if (op === 'and' ? !result : result) break;
  }
  const test = traceExpect.getState().currentTestName?.replace(/ \\(with seed=-?\\d+\\)$/, '') ?? null;
  const row = {test, decision, vector, facts, result};
  const key = JSON.stringify(row);
  if (!traceSeen.has(key)) { traceSeen.add(key); traceWrite(${JSON.stringify(output)}, key + '\\n'); }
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
p=pathlib.Path('.cache/test-strength/mcdc-references')
raw=[json.loads(x) for x in p.joinpath('trace.jsonl').read_text().splitlines()]
unique={json.dumps(x,sort_keys=True):x for x in raw}
rows=[unique[k] for k in sorted(unique) if unique[k]['test']]
reports=[]
for name,n,op in [('list',2,'or'),('dispatch',4,'or'),('skip',3,'or'),('conflict',2,'and'),('unknown',2,'and')]:
 selected=[r for r in rows if r['decision']==name]
 assert selected
 def expr(v): return z3.And(*v) if op=='and' else z3.Or(*v)
 def feasible(s,v):
  if name in ('list','dispatch'): s.add(z3.PbLe([(x,1) for x in v],1))
  if name=='conflict': s.add(z3.Implies(z3.Not(v[0]),v[1]))
 for r in selected:
  v=r['facts']; assert r['result']==(all(v) if op=='and' else any(v))
  expected=[]; active=True
  for x in v:
   expected.append(x if active else None)
   if (not x if op=='and' else x): active=False
  assert r['vector']==expected
  s=z3.Solver(); feasible(s,[z3.BoolVal(x) for x in v]); assert s.check()==z3.sat
 conditions=[]
 for i in range(n):
  a=z3.Bools(' '.join(f'a{j}' for j in range(n))); b=z3.Bools(' '.join(f'b{j}' for j in range(n)))
  s=z3.Solver(); feasible(s,a); feasible(s,b)
  s.add(a[i]!=b[i],expr(a)!=expr(b),*[a[j]==b[j] for j in range(n) if j!=i])
  pairs=[]
  while s.check()==z3.sat:
   m=s.model(); values=[z3.is_true(m.eval(x,model_completion=True)) for x in [*a,*b]]
   x,y=values[:n],values[n:]
   if x<y: pairs.append([x,y])
   s.add(z3.Or(*[x!=v for x,v in zip([*a,*b],values)]))
  witnesses=[]
  for pair in sorted(pairs):
   endpoints=[]
   for v in pair:
    matches=[r for r in selected if r['facts']==v and r['vector'][i] is not None]
    preferred=[r for r in matches if r['test'] in ('hand geometry keeps conflicting required side hints as metadata', 'references reject unknown and repeated nodes within one hint only')]
    endpoints.append((preferred or matches)[0] if matches else None)
   if all(endpoints): witnesses.append(dict(logical_pair=pair,observations=endpoints))
  conditions.append(dict(condition=i+1,possible_pairs=pairs,existing_pairs=len(witnesses),witnesses=witnesses))
 reports.append(dict(decision=name,conditions=conditions,vectors=sorted(set(tuple(r['vector']) for r in selected),key=str),facts=sorted(set(tuple(r['facts']) for r in selected)),observations=len(selected)))
files=['src/schema/references.ts','src/schema/hints.ts',*sorted(str(f) for f in pathlib.Path('test/unit').rglob('*.test.ts'))]
hashes={f:hashlib.sha256(pathlib.Path(f).read_bytes()).hexdigest() for f in files}
p.joinpath('source-test-hashes.json').write_text(json.dumps(hashes,indent=2)+'\n')
result=dict(solver=z3.get_version_string(),decisions=len(reports),conditions=sum(len(r['conditions']) for r in reports),pairs_present=sum(c['existing_pairs']>0 for r in reports for c in r['conditions']),pairs_missing=sum(c['existing_pairs']==0 for r in reports for c in r['conditions']),attributed_distinct_observations=len(rows),unattributed_distinct_observations=sum(not x['test'] for x in unique.values()),reports=reports)
p.joinpath('pairs.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({k:v for k,v in result.items() if k!='reports'},indent=2))
for r in reports:
 print(r['decision'],r['vectors'],r['facts'])
 for c in r['conditions']:
  print(c['condition'],[(w['logical_pair'],[x['test'] for x in w['observations']]) for w in c['witnesses']])
```

## Validation

Typecheck, lint and all 604 fast related tests / 52 files passed (6.47 seconds).
The two prior mutation groups recount unchanged, with measured source hashes
matching the working tree. All fifteen survivor probes reproduce their recorded
outputs, including acceptance of agreeing required sides by the original code.
Prettier, the 500-line evidence limit and `git diff --check` passed. Full verify
is not due in iteration 8; iteration 6 passed it. Research remains unfinished.
