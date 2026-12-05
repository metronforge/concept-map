# MC/DC: SVG path parser compound decisions

Partial audit measured on 5 December 2026 (local time). Before this experiment,
no fresh parser decision report or independence pairs were documented.
This audit adds **five decisions, eleven condition obligations, ten with
existing witnesses and one missing**. Fresh mutation coverage remains two of
four groups, with 73 undetected mutants reviewed by hand. The checker mutation
rerun, including this parser, remains pending. No source or test changes are made.

## Decisions and existing witnesses

All decisions are in `src/layout/stages/path-syntax.ts`. A logical pair holds
all other conditions fixed. In trace vectors, `-` means unevaluated. For the
first three decisions, pure facts are also recorded for skipped comparisons,
so their pairs do not depend on assigning arbitrary values to those facts.
A/B/C denote conditions in source order.

| Decision               | Conditions                                                     | Logical pairs with existing witnesses          | Observed vectors   | Missing  |
| ---------------------- | -------------------------------------------------------------- | ---------------------------------------------- | ------------------ | -------- |
| Arc flag               | A: command is arc; B: index is 3; C: index is 4; A && (B ∣∣ C) | A: 001/101 and 010/110; B: 100/110; C: 100/101 | 0--, 100, 101, 11- | None     |
| Keep command           | A: first group; B: command is not moveto; A ∣∣ B               | A: 00/10                                       | 00, 1-             | B: 00/01 |
| Reject initial command | A: no previous segment; B: command is not moveto; A && B       | A: 01/11; B: 10/11                             | 0-, 10, 11         | None     |
| Scan separator         | A: command has arguments; B: separator consumed comma; A && B  | A: 01/11; B: 10/11                             | 0-, 10, 11         | None     |
| Repeat arguments       | A: command has arguments; B: number ahead; A && B              | A: 01/11; B: 10/11                             | 0-, 10, 11         | None     |

The flag-index predicates cannot both be true. Z3 excludes that combination
at both endpoints. All eleven condition obligations remain feasible.
The count is obligations with at least one existing pair, not all possible
pairs: the arc-kind condition has two witnessed pairs and counts once.

Concrete witnesses were read in the existing tests:

- `test/unit/layout/path-syntax.test.ts`: the compact arc
  `M0 0A10 10 0 0110 20` asserts every command and numeric argument, including
  both flags. Its parameter indices distinguish B and C. Non-arc C/Q command
  indices in `test/unit/report/plane.test.ts`, “turn curves into chords”,
  supply the false arc-kind endpoint; that test asserts sampled curve points
  and lengths, rather than only executing the parser.
- The implicit-moveto test `M0,0 10,20` asserts M followed by L; the whitespace,
  h/v/Z example asserts the first M unchanged. These witness the first-group
  pair. Both uppercase and lowercase implicit moveto cases are asserted.
- `L10 20` asserts rejection for lacking an initial moveto; the valid h/v/Z
  example supplies both the initial moveto and later non-moveto facts for
  the two initial-command pairs.
- The valid h/v/Z example, the repeated-moveto example and
  `M0 0 L10 20,` (asserted trailing-comma rejection) supply the separator and
  repeat masking pairs. The first separator predicate protects a stateful
  scanner call; its skipped endpoint does not prove what that call would do.

## Missing pair and limits

No attributed execution has `first = false` with a non-moveto command in
`implicit()`. Existing tests exercise repeated argument groups after M/m but
not after L/H/V/C/etc. A provisional follow-up is a fast-check property that
compares an explicit repeated command with its implicit argument-group form,
checking both parsed commands and numbers, across command kind and case.
It should include the missing MC/DC pair. The parser's production behavior is
not shown wrong by this missing test; no bug or test rewrite is claimed.

The first three rows use unique-cause logical pairs supported by recorded
pure facts, with evaluation masks retained. The last two use masking pairs:
other skipped predicates match either logical value while the target must
be evaluated at both endpoints. `separator()` is invoked exactly as before;
we never call it merely to fill in an unevaluated operand. The original zero
arity result in the repeat guard becomes false under observation; the `if`
uses its truth value, so the branch is preserved.

This is an audit of all five compound Boolean expressions in this module,
not all parser branches or an overall module percentage. Single-condition
errors, loop bounds, token regular expressions, optional-match results,
error-message selection and the lowercase/uppercase implicit-command ternary
are outside these eleven obligations. Existing exact parsed-array assertions
are useful command/argument oracles; their presence is no reason to rewrite
them. Final priorities await remaining mutation groups and the final author
recommendation. No CI threshold is proposed here.

## Measurement and reproduction

Use locked Node dependencies and the external Z3 environment from the
[URL audit](mcdc.md). The observer is a Vitest in-memory transform; it refuses
ambiguous source replacements. It traces both suites, deduplicates per module
instance, then deduplicates globally in the generator. Each observation is a
unique test/decision/vector/outcome/facts tuple, not an invocation count.
Source and all 220 unit-test hashes are saved (221 files). Unattributed module
setup observations are counted separately and never used as test witnesses.

```sh
mkdir -p .cache/test-strength/mcdc-path
```

Save as `.cache/test-strength/mcdc-path/trace.config.mjs`:

```js
import { defineConfig } from "vitest/config";
import path from "node:path";
const output = path.resolve(".cache/test-strength/mcdc-path/trace.jsonl");
export default defineConfig({
  plugins: [
    {
      name: "observe-parser-decisions",
      enforce: "pre",
      transform(code, id) {
        if (!id.endsWith("/src/layout/stages/path-syntax.ts")) return;
        const edits = [
          [
            'lower === "a" && (k === 3 || k === 4)',
            'trace("flag", [() => lower === "a", () => k === 3, () => k === 4], [lower === "a", k === 3, k === 4])',
          ],
          [
            'first || command.toLowerCase() !== "m"',
            'trace("implicit", [() => first, () => command.toLowerCase() !== "m"], [first, command.toLowerCase() !== "m"])',
          ],
          [
            '!segments.length && lower !== "m"',
            'trace("initial", [() => !segments.length, () => lower !== "m"], [!segments.length, lower !== "m"])',
          ],
          [
            "ARITY[lower] > 0 && scan.separator()",
            'trace("separator", [() => ARITY[lower] > 0, () => scan.separator()])',
          ],
          [
            "ARITY[lower] && scan.numberAhead()",
            'trace("repeat", [() => !!ARITY[lower], () => scan.numberAhead()])',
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
function trace(name, operands, facts) {
  const vector = Array(operands.length).fill(null);
  const read = i => (vector[i] = !!operands[i]());
  const result = name === 'flag' ? read(0) && (read(1) || read(2))
    : name === 'implicit' ? read(0) || read(1) : read(0) && read(1);
  const test = traceExpect.getState().currentTestName?.replace(/ \\(with seed=-?\\d+\\)$/, '') ?? null;
  const row = {test, decision: name, vector, result, facts};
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

Save as `.cache/test-strength/mcdc-path/generate.py`:

```python
import hashlib,itertools,json,pathlib,z3
p=pathlib.Path('.cache/test-strength/mcdc-path')
unique={json.dumps(x,sort_keys=True):x for x in map(json.loads,p.joinpath('trace.jsonl').read_text().splitlines())}
rows=[unique[k] for k in sorted(unique) if unique[k]['test']]
def expr(name,v):
    if name=='flag': return z3.And(v[0],z3.Or(v[1],v[2]))
    if name=='implicit': return z3.Or(*v)
    return z3.And(*v)
def evaluate(name,v):
    if name=='flag': return v[0] and (v[1] or v[2])
    if name=='implicit': return any(v)
    return all(v)
def mask(name,v):
    if name=='flag': return [v[0],v[1] if v[0] else None,v[2] if v[0] and not v[1] else None]
    if name=='implicit': return [v[0],v[1] if not v[0] else None]
    return [v[0],v[1] if v[0] else None]
reports=[]
for name,n in [('flag',3),('implicit',2),('initial',2),('separator',2),('repeat',2)]:
    selected=[x for x in rows if x['decision']==name]
    # Verify every mask/outcome has at least one feasible logical completion.
    for row in selected:
        completions=[v for v in itertools.product([False,True],repeat=n)
                     if not (name=='flag' and v[1] and v[2]) and mask(name,v)==row['vector'] and evaluate(name,v)==row['result'] and ('facts' not in row or row['facts']==list(v))]
        assert completions,row
    conditions=[]
    for i in range(n):
        a=z3.Bools(' '.join(f'a{j}' for j in range(n)))
        b=z3.Bools(' '.join(f'b{j}' for j in range(n)))
        s=z3.Solver()
        s.add(a[i]!=b[i],expr(name,a)!=expr(name,b))
        s.add(*[a[j]==b[j] for j in range(n) if j!=i])
        if name=='flag': s.add(z3.Not(z3.And(a[1],a[2])),z3.Not(z3.And(b[1],b[2])))
        pairs=[]
        while s.check()==z3.sat:
            m=s.model(); values=[z3.is_true(m.eval(x,model_completion=True)) for x in [*a,*b]]
            x,y=values[:n],values[n:]
            if x<y: pairs.append([x,y])
            s.add(z3.Or(*[x!=v for x,v in zip([*a,*b],values)]))
        witnesses=[]
        for x,y in sorted(pairs):
            endpoints=[]
            for v in [x,y]:
                matches=[r for r in selected if r['vector'][i] is not None and r['vector']==mask(name,v) and r['result']==evaluate(name,v) and ('facts' not in r or r['facts']==v)]
                direct=sorted([r for r in matches if r['test'].startswith(('valid path','invalid path'))],key=lambda r:(not r['test'].startswith('valid path'),r['test']))
                endpoints.append((direct or matches)[0] if matches else None)
            if all(endpoints): witnesses.append(dict(logical_pair=[x,y],observations=endpoints))
        conditions.append(dict(condition=i+1,possible_pairs=len(pairs),existing_pairs=len(witnesses),witnesses=witnesses))
    reports.append(dict(decision=name,conditions=conditions,vectors=sorted(set(tuple(r['vector']) for r in selected),key=str),observations=len(selected)))
files=['src/layout/stages/path-syntax.ts',*sorted(str(f) for f in pathlib.Path('test/unit').rglob('*.test.ts'))]
hashes={f:hashlib.sha256(pathlib.Path(f).read_bytes()).hexdigest() for f in files}
p.joinpath('source-test-hashes.json').write_text(json.dumps(hashes,indent=2)+'\n')
result=dict(solver=z3.get_version_string(),decisions=len(reports),conditions=sum(len(r['conditions']) for r in reports),pairs_present=sum(c['existing_pairs']>0 for r in reports for c in r['conditions']),pairs_missing=sum(c['existing_pairs']==0 for r in reports for c in r['conditions']),attributed_distinct_observations=len(rows),unattributed_distinct_observations=sum(not x['test'] for x in unique.values()),reports=reports)
p.joinpath('pairs.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({k:v for k,v in result.items() if k!='reports'},indent=2))
for r in reports:
    print(r['decision'],r['vectors'])
    for c in r['conditions']:
        print(c['condition'],[(w['logical_pair'],[x['test'] for x in w['observations']]) for w in c['witnesses']])
```

Run:

```sh
rm -f .cache/test-strength/mcdc-path/trace.jsonl
npx vitest related src/layout/stages/path-syntax.ts --run --config .cache/test-strength/mcdc-path/trace.config.mjs
/tmp/concept-map-209-mcdc-venv/bin/python .cache/test-strength/mcdc-path/generate.py
npm run typecheck
npm run lint
npx vitest related src/layout/stages/path-syntax.ts --run
UNIT_TEST_BUDGET_SECONDS=60 npm run verify
git diff --check
```

`trace.jsonl` retains observed evaluation masks, pure facts, outcomes and test
names. `pairs.json` holds solver pairs and concrete witnesses;
`source-test-hashes.json` holds source provenance. `baseline.json` records
zero prior parser reports/pairs, five other MC/DC reports, two fresh mutation
groups and 73 reviewed undetected mutants.

## Validation

The observed run passed **997 tests in 86 files in 40.72 seconds**. Scripts
extracted from this report replayed all decisions, pairs, fixed witnesses,
5,102 distinct attributed observations, seven excluded unattributed
observations and 221 hashes exactly (997 tests, 42.36 seconds). The fast
uninstrumented related run passed 813 tests in 79 files (11.46 seconds,
concurrent with the trace). Both mutation recounts and their source checks
were identical before and after. No new mutation run was performed.

Type check, lint and full `npm run verify` passed, including 1,733 fast tests
in 14.1 seconds under the explicit 60-second budget. Final Prettier, evidence
line limits and `git diff --check` passed.
No sketch scorer, picture or browser test is affected: the tracked changes
only document research. There is no production, test, threshold or drawing
change. Remaining mutation groups, cheaper modes, other decisions, hint
interactions and the final author recommendation remain unfinished; no DONE
is written.
