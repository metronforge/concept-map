# MC/DC: URL policy

This is a partial decision audit, measured on 4 December 2026. **One decision,
two conditions, two independence pairs present in existing tests, zero missing
pairs** under masking MC/DC. Other requested decisions remain unmeasured;
these figures are not a repository-wide MC/DC percentage.

## Conditions and observed pairs

At `src/render/url.ts:18`, the decision is `A || B`:

- A: the normalized text has no scheme (`!scheme`).
- B: its lowercased scheme belongs to `http`, `https`, `mailto`.

`X` means B is not evaluated because A is true. The pairs below come from
`test/unit/url-policy.test.ts`, whose parameterized tests assert the actual
return value. Each condition changes the outcome while the other condition
is held fixed or masked by short-circuit evaluation.

| Condition | Existing inputs (test lines)                                   | Runtime vectors (A, B) | Outcomes      | Missing |
| --------- | -------------------------------------------------------------- | ---------------------- | ------------- | ------- |
| A         | `javascript:alert(1)` (13), `//example.com/path` (28)          | (F, F), (T, X)         | refuse, allow | no      |
| B         | `javascript:alert(1)` (13), `https://example.com/a?b=1#c` (25) | (F, F), (F, T)         | refuse, allow | no      |

All 23 direct URL cases were extracted from the test's literal arrays and
executed against the current source in memory. Ten refuse a scheme, four
allow a scheme, and nine have no scheme. There are 90 existing input pairs
for A and 40 for B; these are combinations of cases, not extra obligations.
The related test run independently confirms their assertions execute.

Z3 5.4.2 generated feasible independence vectors for `A || B`, with B
**totalized to false** when there is no scheme and constraint `!(A && B)`.
The (T, T) vector is infeasible. The solver returns both orientations of
each pair. Totalization is a modeling convention: at runtime B is X in the
A pair. We claim masking MC/DC, not evaluation of B on a missing scheme or
strict unique-cause coverage of every evaluated operand. Regex internals
and membership comparisons are not counted as additional Boolean operands
of this source decision. The rendering ternary in `link` has one condition
and is outside this compound-decision count.

## What the pairs do not establish

[The fresh mutation baseline](mutation.md) reports 27 URL mutants: 24 killed,
three survived. Two non-equivalent survivors remove a trim anchor, causing
internal spaces to be stripped. `java script:alert(1)` is allowed as a relative
URL by the original code but refused after either mutation. This input is
absent from the 23 direct cases. The third survivor changes trailing trimming
without affecting scheme detection and was classified as equivalent.

Thus complete independence pairs for the final decision coexist with missing
input partitions in preprocessing. No new production bug is claimed. A
follow-up should use fast-check to generate internal spaces, tab/newline
normalization and leading/trailing controls, while preserving the intended
relative/absolute distinction. Retain the condition pairs for compound guards.
This is a provisional recommendation from one decision, not a final threshold
proposal or authorization to rewrite tests. Mutation groups, other decisions,
interactions and the final author recommendation remain unfinished.

## Reproduce

Use the locked Node dependencies. The Python environment stays outside the
repository; raw observations and the generator stay in the ignored cache.
No production file is edited, and no recorded quality evidence is regenerated.

```sh
npm run build
python3 -m venv /tmp/concept-map-209-mcdc-venv
/tmp/concept-map-209-mcdc-venv/bin/pip install z3-solver==5.4.2.0
mkdir -p .cache/test-strength/mcdc-url
```

Save the following as `.cache/test-strength/mcdc-url/observe.mjs`:

```js
import fs from "node:fs";
import crypto from "node:crypto";
import ts from "typescript";
import { pathToFileURL } from "node:url";
import path from "node:path";
const dir = ".cache/test-strength/mcdc-url";
const file = "src/render/url.ts";
const source = fs.readFileSync(file, "utf8");
const testFile = "test/unit/url-policy.test.ts";
const tests = fs.readFileSync(testFile, "utf8");
const ast = ts.createSourceFile(testFile, tests, ts.ScriptTarget.Latest, true);
const cases = [];
for (const statement of ast.statements) {
  if (!ts.isVariableStatement(statement)) continue;
  for (const declaration of statement.declarationList.declarations) {
    const name = declaration.name.getText(ast);
    if (!["safe", "unsafe"].includes(name)) continue;
    if (!ts.isArrayLiteralExpression(declaration.initializer))
      throw Error("Nonliteral inputs");
    for (const item of declaration.initializer.elements) {
      if (!ts.isStringLiteral(item)) throw Error("Nonstring input");
      cases.push({
        url: item.text,
        expected: name === "safe",
        line: ast.getLineAndCharacterOfPosition(item.getStart(ast)).line + 1,
      });
    }
  }
}
if (cases.length !== 23) throw Error("Review test extraction");
const decision = "return !scheme || SAFE_SCHEMES.has(scheme[1].toLowerCase());";
if (source.split(decision).length !== 2)
  throw Error("Review decision extraction");
async function load(text) {
  let js = ts.transpileModule(text, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2023,
    },
  }).outputText;
  const base = pathToFileURL(path.resolve("dist/render/url.js"));
  js = js.replace(
    /from (["'])(\.[^"']+)\1/g,
    (_, q, relative) => `from ${q}${new URL(relative, base).href}${q}`,
  );
  return import(
    "data:text/javascript;base64," + Buffer.from(js).toString("base64")
  );
}
const original = await load(source);
const traced = await load(
  source.replace(
    decision,
    `return { a: !scheme, b: scheme ? SAFE_SCHEMES.has(scheme[1].toLowerCase()) : null, decision: !scheme || SAFE_SCHEMES.has(scheme[1].toLowerCase()) };`,
  ),
);
const rows = cases.map((c) => {
  const row = {
    ...c,
    ...traced.isSafeUrl(c.url),
    actual: original.isSafeUrl(c.url),
  };
  if (row.actual !== row.expected || row.decision !== row.actual)
    throw Error(JSON.stringify(row));
  return row;
});
const probes = [
  "java script:alert(1)",
  "javascript:alert(1)",
  "https://example.com",
];
const partitions = probes.map((url) => ({
  url,
  ...traced.isSafeUrl(url),
  actual: original.isSafeUrl(url),
}));
const hash = (s) => crypto.createHash("sha256").update(s).digest("hex");
const result = {
  hashes: { [file]: hash(source), [testFile]: hash(tests) },
  cases: rows,
  partitions,
};
fs.writeFileSync(
  `${dir}/observations.json`,
  JSON.stringify(result, null, 2) + "\n",
);
console.log(
  JSON.stringify(
    { cases: rows.length, partitions, hashes: result.hashes },
    null,
    2,
  ),
);
```

Save the generator as `.cache/test-strength/mcdc-url/generate.py`:

```python
import itertools,json,pathlib,z3
p=pathlib.Path('.cache/test-strength/mcdc-url')
raw=json.loads((p/'observations.json').read_text())
a,b,c,d=z3.Bools('a b c d')
def valid(x,y): return z3.Not(z3.And(x,y))
pairs={}
for name,left,right,other_l,other_r in [('A',a,c,b,d),('B',b,d,a,c)]:
    s=z3.Solver()
    s.add(valid(a,b),valid(c,d),left!=right,other_l==other_r,z3.Or(a,b)!=z3.Or(c,d))
    found=[]
    while s.check()==z3.sat:
        m=s.model()
        values=[z3.is_true(m.eval(x,model_completion=True)) for x in [a,b,c,d]]
        found.append([values[:2],values[2:]])
        s.add(z3.Or(*[x!=z3.BoolVal(v) for x,v in zip([a,b,c,d],values)]))
    pairs[name]=found
observed=[]
for name,index in [('A',0),('B',1)]:
    candidates=[]
    for x,y in itertools.combinations(raw['cases'],2):
        xv=[x['a'],bool(x['b'])]; yv=[y['a'],bool(y['b'])]
        if xv[index]!=yv[index] and xv[1-index]==yv[1-index] and x['actual']!=y['actual']:
            candidates.append({'lines':[x['line'],y['line']],'urls':[x['url'],y['url']],'runtime':[[x['a'],x['b']],[y['a'],y['b']]],'decisions':[x['actual'],y['actual']]})
    assert candidates
    observed.append({'condition':name,'existing_pairs':len(candidates),'representative':candidates[0]})
result={'solver':z3.get_version_string(),'decisions':1,'conditions':2,'masking_pairs_present':2,'missing_masking_pairs':0,'totalized_unique_cause_vectors':pairs,'observed':observed,'note':'B is null when short-circuited; totalized as false only in the Boolean model. A uses masking MC/DC at runtime.'}
(p/'pairs.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result,indent=2))
```

Run both, then run the existing related tests:

```sh
node .cache/test-strength/mcdc-url/observe.mjs
/tmp/concept-map-209-mcdc-venv/bin/python .cache/test-strength/mcdc-url/generate.py
npx vitest related src/render/url.ts --run
```

`observations.json` contains source/test SHA-256 hashes, all 23 existing
inputs, their lines, condition values and original/traced results, plus three
partition probes. `pairs.json` holds solver vectors, selected existing pairs
and counts. `baseline.json` records the starting count: zero documented URL
decisions or pairs. The experiment adds one audited decision and two pairs;
it adds no tests. Mutation coverage stays at two of four fresh groups and
73 manually reviewed undetected mutants.

## Validation

Build, type check and lint passed. `npx vitest related src/render/url.ts --run`
passed **74 tests in eight files**, in 1.65 seconds. Extracting both scripts
from this report and rerunning them produced identical observations, hashes,
vectors and pair counts. Prettier and `git diff --check` passed. Validation
logs remain in the cache directory. No drawing implementation changed; no
sketch scorer, pictures or browser tests were needed. This is loop iteration 1
of the resumed invocation; full verification is not due and the overall task
is not marked done.
