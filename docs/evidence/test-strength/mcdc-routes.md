# MC/DC: arrow route verdicts

Partial audit measured on 5 December 2026 (local time). Before this experiment,
no fresh arrow-route decision report or independence pairs were documented.
This audit adds **six decisions, eight condition obligations, eight with
existing witnesses and zero missing**. Four decisions have one condition;
for those, this is branch coverage, not a compound-condition finding.
Fresh mutation coverage remains two of four groups, with 73 undetected mutants
reviewed by hand. The checker mutation rerun, including this module, is pending.
No source or test changes are made.

## Decisions and existing witnesses

All locations below refer to `src/layout/stages/edge-routes.ts`.
A vector records operands in source order; `-` means the second operand was
not evaluated. Each table row supplies a false-result and true-result witness.
Names refer to tests in `test/unit/report/edge-routes.test.ts`.

| Decision                                   | Conditions                                 | False → true trace vectors | Existing witnesses (false; true)                                                |
| ------------------------------------------ | ------------------------------------------ | -------------------------- | ------------------------------------------------------------------------------- |
| Empty, line 87                             | No positive-length subpaths                | 0 → 1                      | a straight route is valid; a moveto only draws no line                          |
| Subpath break, line 91, first operand      | A: subpath index is nonzero                | 0- → 11                    | a straight route is valid; disconnected subpaths are reported                   |
| Subpath break, line 91, second operand     | B: separation exceeds tolerance            | 10 → 11                    | connected subpaths is valid; disconnected subpaths are reported                 |
| Disconnected, line 93                      | Some subpath break exists                  | 0 → 1                      | a straight route is valid; disconnected subpaths are reported                   |
| Detached, line 101                         | Endpoint gap exceeds 0.4 × label text size | 0 → 1                      | a straight route is valid; one detached end is reported with its gap in em      |
| Penetrates, line 107                       | Maximum inward depth exceeds tolerance     | 0 → 1                      | a straight route is valid; starting at the source centre penetrates its own box |
| Segment candidate, line 58, first operand  | A: t ≥ 0                                   | 0- → 11                    | a straight route is valid (both)                                                |
| Segment candidate, line 58, second operand | B: t ≤ 1                                   | 10 → 11                    | a straight route is valid (both)                                                |

The four outer-verdict tests assert empty or specific defect lists, rather than
only invoking the checker. The connected and disconnected cases assert that
only the latter reports a break. The segment-candidate witnesses come from
different internal evaluations within the same straight-route test. Its public
assertion checks the absence of defects; it does not independently assert the
candidate list or segment-depth maximum. Those are execution witnesses for the
internal decision, not proof of a complete depth oracle.

## Short-circuit method and limits

Both compound decisions are A && B. Z3 enumerates the two unique-cause logical
pairs, 01/11 for A and 10/11 for B. The observer preserves short-circuit evaluation
and matches unevaluated operands as don't-cares. The observed 0- endpoint matches
the logical 01 assignment; it does not show B being evaluated. **These are
masking pairs**, with the target condition evaluated at both endpoints. No
unique-cause execution claim is made for a skipped operand. In the break guard,
B is undefined for the first subpath because there is no preceding subpath;
no fictitious distance is computed there. For the segment range, t < 0 implies
t ≤ 1 for finite t, but the skipped operand is still recorded as unevaluated.

The observer traces the two callbacks and four outer verdicts, not every branch
in the module. In particular, collection iteration and `some()` termination,
missing-box ternaries, the slope guard, geometric distance calculations,
rounding and the maximum over segment candidates are outside these eight
obligations. This is not a module MC/DC percentage. The callback's original
numeric zero for k = 0 becomes Boolean false in instrumentation; `some()` observes
the same truth value. Other operands and the short-circuit order are retained.
The trace asserts that all recorded outcomes and evaluation masks match the
modeled decisions. Only an in-memory Vitest transform instruments the code.

## Boundaries and follow-up

The trace records whether the detached-end gap and inward depth lie below,
at or above their thresholds. Both sides occur for both verdicts. An exact
penetration-threshold equality occurs, while **no exact attachment-threshold
equality occurs** in these related tests. The range filter sees t = 0 and t = 1,
as well as values outside the range. These are execution observations, not a
count of assertions specifically testing each boundary. The break-distance
threshold equality is not separately traced in this experiment.

The existing tests' “stops short for the arrow marker” example establishes an
allowed gap, but does not assert the exact 0.4 em threshold. Complete Boolean
pairs therefore do not establish protection against changing > to ≥ at that
threshold. A provisional follow-up is a fast-check property around endpoint
attachment tolerance and scale, plus a property for the segment-depth maximum
against an independent geometric construction. Preserve the existing defect
assertions; this audit gives no reason to delete them. Follow-ups must include
MC/DC for compound guards they change. Priority and test design remain for the
final author recommendation after the checker mutation run; no new production
bug is established here and no threshold or test is rewritten.

## Measurement

The instrumented related run uses both fast and slow suites: **976 tests in
81 files passed in 34.86 seconds**. It recorded 4,217 distinct attributed
observations and none unattributed. Each observation is a unique combination
of test name, decision, evaluated vector, outcome and boundary category;
it is not an invocation count. Deduplication avoids logging every candidate
in repeated geometry calculations. Raw traces retain one row per distinct
observation per transformed module instance, and the generator deduplicates
again across instances. Test names are normalized only by removing property
seed suffixes. Source and all 220 unit-test hashes are saved (221 files).

The aggregate contains both outcomes for each one-condition decision and all
three evaluated vectors (0-, 10, 11) for each compound decision. Witnesses in
the table are preferred over indirect layout calls because their assertions
were manually reviewed. Random property trials may change the observation
count; compare the decisions, pair inventory, fixed witnesses and source/test
hashes separately from timings and observation totals.

## Reproduce

Use locked Node dependencies and the external Z3 environment from the
[URL audit](mcdc.md). Raw reports and scripts stay in the ignored cache.
The code blocks below are the complete observer and generator.

```sh
mkdir -p .cache/test-strength/mcdc-routes
```

Save as `.cache/test-strength/mcdc-routes/trace.config.mjs`:

```js
import { defineConfig } from "vitest/config";
import path from "node:path";
const output = path.resolve(".cache/test-strength/mcdc-routes/trace.jsonl");
export default defineConfig({
  plugins: [
    {
      name: "observe-route-decisions",
      enforce: "pre",
      transform(code, id) {
        if (!id.endsWith("/src/layout/stages/edge-routes.ts")) return;
        const edits = [
          ["if (!lines.length)", 'if (traceOne("empty", !lines.length))'],
          [
            "k && pointGap(line[0], [...lines[k - 1].at(-1)!, 0, 0]) > tolerance",
            'traceAnd("breaks", [() => !!k, () => pointGap(line[0], [...lines[k - 1].at(-1)!, 0, 0]) > tolerance])',
          ],
          ["if (breaks)", 'if (traceOne("disconnected", breaks))'],
          [
            "if (gap > ATTACH_TOLERANCE * size)",
            'if (traceOne("detached", gap > ATTACH_TOLERANCE * size, Math.sign(gap - ATTACH_TOLERANCE * size)))',
          ],
          [
            "if (depth > tolerance)",
            'if (traceOne("penetrates", depth > tolerance, Math.sign(depth - tolerance)))',
          ],
          [
            "t >= 0 && t <= 1",
            'traceAnd("range", [() => t >= 0, () => t <= 1], t === 0 ? "start" : t === 1 ? "end" : "other")',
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
function traceRecord(decision, vector, result, boundary) {
  const test = traceExpect.getState().currentTestName?.replace(/ \\(with seed=-?\\d+\\)$/, '') ?? null;
  const row = { test, decision, vector, result, boundary };
  const key = JSON.stringify(row);
  if (!traceSeen.has(key)) {
    traceSeen.add(key);
    traceWrite(${JSON.stringify(output)}, key + '\\n');
  }
  return result;
}
function traceOne(name, value, boundary) {
  return traceRecord(name, [!!value], !!value, boundary);
}
function traceAnd(name, operands, boundary) {
  const vector = Array(operands.length).fill(null);
  let result = true;
  for (let i = 0; i < operands.length && result; i++) {
    vector[i] = !!operands[i]();
    result = vector[i];
  }
  return traceRecord(name, vector, result, boundary);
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

Save as `.cache/test-strength/mcdc-routes/generate.py`:

```python
import hashlib,itertools,json,pathlib,z3
p=pathlib.Path('.cache/test-strength/mcdc-routes')
raw=[json.loads(x) for x in p.joinpath('trace.jsonl').read_text().splitlines()]
# Deduplicate again: Vitest can create more than one module instance per test.
unique={json.dumps(x,sort_keys=True):x for x in raw}
rows=[unique[k] for k in sorted(unique) if unique[k]['test']]
direct_names={
    'a straight route is valid', 'connected subpaths is valid',
    'a moveto only draws no line', 'disconnected subpaths are reported',
    'one detached end is reported with its gap in em',
    'starting at the source centre penetrates its own box',
}
reports=[]
for name,n in [('empty',1),('breaks',2),('disconnected',1),('detached',1),('penetrates',1),('range',2)]:
    selected=[x for x in rows if x['decision']==name]
    assert selected
    def decision(v): return all(v)
    for row in selected:
        v=row['vector']
        assert row['result']==all(x is True for x in v)
        assert v[0] is not None
        if n==2: assert (v[1] is None)==(not v[0])
    conditions=[]
    for i in range(n):
        a=z3.Bools(' '.join(f'a{j}' for j in range(n)))
        b=z3.Bools(' '.join(f'b{j}' for j in range(n)))
        s=z3.Solver()
        s.add(a[i]!=b[i],z3.And(*a)!=z3.And(*b))
        s.add(*[a[j]==b[j] for j in range(n) if j!=i])
        pairs=[]
        while s.check()==z3.sat:
            m=s.model()
            values=[z3.is_true(m.eval(x,model_completion=True)) for x in [*a,*b]]
            x,y=values[:n],values[n:]
            if x<y: pairs.append([x,y])
            s.add(z3.Or(*[x!=v for x,v in zip([*a,*b],values)]))
        witnesses=[]
        for x,y in sorted(pairs):
            # The target must be evaluated at both ends. Other skipped
            # predicates match either logical value: masking, not evaluation.
            match=lambda row,v: row['vector'][i] is not None and all(r is None or r==b for r,b in zip(row['vector'],v))
            endpoints=[]
            for v in [x,y]:
                matches=[r for r in selected if match(r,v)]
                direct=[r for r in matches if r['test'] in direct_names]
                endpoints.append((direct or matches)[0] if matches else None)
            if all(endpoints): witnesses.append(dict(logical_pair=[x,y],observations=endpoints))
        conditions.append(dict(condition=i+1,possible_pairs=len(pairs),existing_pairs=len(witnesses),witnesses=witnesses))
    reports.append(dict(decision=name,conditions=conditions,vectors=sorted(set(tuple(r['vector']) for r in selected),key=str),observations=len(selected),boundaries=sorted(set(str(r.get('boundary')) for r in selected))))
files=['src/layout/stages/edge-routes.ts',*sorted(str(f) for f in pathlib.Path('test/unit').rglob('*.test.ts'))]
hashes={f:hashlib.sha256(pathlib.Path(f).read_bytes()).hexdigest() for f in files}
p.joinpath('source-test-hashes.json').write_text(json.dumps(hashes,indent=2)+'\n')
result=dict(solver=z3.get_version_string(),decisions=len(reports),conditions=sum(len(r['conditions']) for r in reports),pairs_present=sum(c['existing_pairs']>0 for r in reports for c in r['conditions']),pairs_missing=sum(c['existing_pairs']==0 for r in reports for c in r['conditions']),attributed_distinct_observations=len(rows),unattributed_distinct_observations=sum(not x['test'] for x in unique.values()),reports=reports)
p.joinpath('pairs.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps({k:v for k,v in result.items() if k!='reports'},indent=2))
for r in reports:
    print(r['decision'],r['vectors'],r['boundaries'])
    for c in r['conditions']:
        print(c['condition'],[(w['logical_pair'],[x['test'] for x in w['observations']]) for w in c['witnesses']])
```

Run:

```sh
rm -f .cache/test-strength/mcdc-routes/trace.jsonl
npx vitest related src/layout/stages/edge-routes.ts --run --config .cache/test-strength/mcdc-routes/trace.config.mjs
/tmp/concept-map-209-mcdc-venv/bin/python .cache/test-strength/mcdc-routes/generate.py
npm run typecheck
npm run lint
npx vitest related src/layout/stages/edge-routes.ts --run
npx prettier --check docs/evidence/test-strength/README.md docs/evidence/test-strength/mcdc-routes.md
git diff --check
```

`trace.jsonl` holds evaluated vectors, outcomes, boundary categories and test
names. `pairs.json` holds solver pairs and concrete witnesses.
`source-test-hashes.json` holds the 221 hashes. `baseline.json` records zero
prior arrow-route reports and pairs, four prior decision reports, two fresh
mutation groups and 73 reviewed undetected mutants.

## Validation

Scripts extracted from this report reproduced all six decisions, eight pairs,
4,217 distinct attributed observations, fixed witnesses and 221 hashes exactly:
976 tests in 81 files passed in 34.61 seconds. The uninstrumented fast related
run passed 792 tests in 74 files (6.76 seconds). Type check, lint, Prettier,
evidence line limits and `git diff --check` passed. Both saved mutation reports
recount identically before and after, including their source-provenance checks. No sketch scorer, picture or browser test is
affected: the tracked changes only document research, without changing source,
tests, thresholds or drawings. Full verification is not due in iteration 5;
it passed in iteration 3 of this resumed invocation. The research remains
unfinished, so this iteration does not write DONE or a final recommendation.
