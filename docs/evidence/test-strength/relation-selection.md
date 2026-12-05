# Relation selection mutation baseline

Fresh partial relation-group run on 5 December 2026. Production code, tests,
checker thresholds and weekly mutation settings are unchanged.

## Run and results

Source revision: `665b14b7b485a2d018a414c0ff430cff593c9c78`.
Both suites ran through `vitest.all.config.ts`, with per-test coverage, four
workers, static mutants enabled and a 20,000 ms timeout allowance. One static
mutant was retained. The initial run passed 762 tests in 111 seconds.
External wall time was **294.48 seconds (4 min 54.48 s)**; Stryker reported
4 min 52 s internally. Node 24.12.0, Linux, 22 logical CPUs. Related tests,
typecheck and lint overlapped the initial run; this is observed cost, not an
isolated benchmark or a cheaper-mode comparison.

| Module                             | Mutants | Killed | Timed out | Survived | No coverage |  Score |
| ---------------------------------- | ------: | -----: | --------: | -------: | ----------: | -----: |
| `src/layout/relation-selection.ts` |      77 |     54 |         0 |       19 |           4 | 70.13% |

Score is killed / generated here: there are no ignored mutants, compile errors
or runner errors. Fresh relation coverage increases from three modules to four.
The complete mutation-group count remains three of four. Reviewed undetected
mutants rise from 169 to **192** (173 survivors and nineteen without coverage);
the six parser runner errors remain inconclusive and outside that review count.
All eleven earlier fresh-report recounts remain unchanged. Historical selection
counts were also 54 killed, nineteen survived and four uncovered. This fresh
run confirms those totals without borrowing historical classifications.

## Manual survivor classes

| Module             | Equivalent | Untested branch | Snapshot/exact value | Missing oracle | Unread message | Total |
| ------------------ | ---------: | --------------: | -------------------: | -------------: | -------------: | ----: |
| Relation selection |          4 |               9 |                    0 |              2 |              8 |    23 |

Every undetected replacement was read with its source, solver producers,
execution witnesses and existing assertions. No new production bug was found.
The classes distinguish missing inputs from assertions that ignore an executed
result; mutator type alone does not establish either. Representative cases:

- IDs 39 and 66 are equivalent under the declared outcome union. Only a
  contradiction has a certificate; only a branch has `preferenceConflict`.
  Reading an absent property yields undefined, preserving these decisions.
  IDs 61 and 63 are also equivalent: a successful prior solve witnesses the
  feasibility of required source rows. Adding a preferred hint cannot turn
  those rows into a source contradiction; preferred conflicts are branches.
- IDs 58, 62 and 65 expose missing preferred engine-order conflicts. Executed
  rejected preferences all report a conflict with accepted preferences. A
  conflict using engine order instead needs reason `undecided`, with paths.
  IDs 70, 72, 74 and 75 also lack preferred grid-uncertain inputs, which need
  that reason with an empty conflict list. ID 70 changes an enum, not prose.
  IDs 8 and 10 lack a required engine-order branch even though their formatter
  guard executes for an undecided refusal.
- IDs 0, 5 and 13 change executed failure messages without changing status or
  paths; no executing assertion reads them. IDs 11 and 12 change an uncovered
  engine-order message and separator. Their unread-message classification
  overlaps missing input coverage, recorded explicitly in the manual list.
- ID 38 inserts a fake path into an executed required undecided refusal;
  `relation-grid.test.ts` asserts only its status. ID 23 passes same-rank hints
  into the stated-relation list. It changes certificate `source.hints` ownership
  and, in a placed case, which anchor moves. Existing geometric verdicts do
  not check the former; a different valid drawing alone does not prove a bug.

These are not examples of exact-value assertions replacing properties. The
suggested follow-up is fast-check properties over all reachable failure outcomes,
including error-path and certificate ownership, plus MC/DC pairs for compound
reason selection with the producer's impossible cases stated explicitly. No
threshold or test rewrite is introduced. Broader survivor assertion sampling
remains pending, as requested in the author's remaining-work order.

Eleven original solver cases satisfy focused status/result assertions. In-memory
replays distinguish all nineteen non-equivalent mutants in **30 mutant/case
observations**. The four equivalents match in 44 case comparisons; their
source-level arguments above, rather than those finite samples, justify the class.
Probes use the real compiled solver, not injected outcomes. Replacements preserve
expression grouping. These observations are examples, not a complete oracle.

## Reproduction and raw files

From the repository root with locked dependencies installed:

````sh
npm run build
mkdir -p .cache/test-strength/relation-selection
python3 - <<'PYBASE'
import hashlib, json, pathlib, re, subprocess
root = pathlib.Path('.cache/test-strength/relation-selection')
files = [pathlib.Path('src/layout/relation-selection.ts')]
files += sorted(pathlib.Path('test/unit').rglob('*.test.ts'))
(root / 'baseline.json').write_text(json.dumps({
    'sourceRevision': subprocess.check_output(['git','rev-parse','HEAD'], text=True).strip(),
    'sourceTestHashes': {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
}, indent=2)+'\n')
# Reuse the generic provenance, outcome and execution-witness recount.
text = pathlib.Path('docs/evidence/test-strength/relation-foundations.md').read_text()
script = re.search(r'### `summarize.py`\s+```python\n(.*?)\n```', text, re.S)[1]
(root / 'summarize.py').write_text(script+'\n')
PYBASE
/usr/bin/time -p -o .cache/test-strength/relation-selection/time.txt \
  npx stryker run --mutate 'src/layout/relation-selection.ts' \
  --reporters clear-text,json --coverageAnalysis perTest \
  --concurrency 4 --timeoutMS 20000 \
  > .cache/test-strength/relation-selection/run.log 2>&1
cp reports/mutation/mutation.json .cache/test-strength/relation-selection/mutation.json
python3 .cache/test-strength/relation-selection/summarize.py
python3 .cache/test-strength/relation-selection/review.py
python3 .cache/test-strength/relation-selection/summarize.py
node .cache/test-strength/relation-selection/probes.mjs
````

The actual run used an ignored config copy with the same options and JSON output
directed into the cache. Both inherit the unchanged weekly config's all-suite
setting. Save the following complete scripts at the named cache paths before
replay. Manual ids belong to this report; review newly measured outcomes again.
Raw report, config, timing, environment, 221 source/test hashes, counts, manual
list, execution witnesses, probes and validation logs remain in the cache folder.

### `review.py`

```python
"""Manual decisions for this report only; not mutator-based classification."""
import json,pathlib
root=pathlib.Path(__file__).parent
reasons={
 '0':('message text no test reads','The failure formatter can return undefined; required-failure tests inspect status/paths instead of the message. All three failure probes distinguish it.'),
 '2':('message text no test reads','Skipping the contradiction message selects undecided wording on an executed contradiction; its status and paths remain correct.'),
 '4':('message text no test reads','The changed contradiction tag only misdispatches the formatter; executed contradiction tests do not read the error text.'),
 '5':('message text no test reads','The executed contradiction message can become empty without affecting inspected error data.'),
 '6':('message text no test reads','Contradiction path separator text is not asserted by the executing tests; the two-pin conflict distinguishes it.'),
 '8':('untested branch','The formatter guard is evaluated only with undecided outcomes, never a required engine-order branch. The required branch probe distinguishes it.'),
 '10':('untested branch','Changing the branch tag affects the absent required engine-order input partition; the required branch probe reaches it.'),
 '11':('message text no test reads','The required engine-order message is uncovered and unasserted. The new required branch probe distinguishes empty text; absent input overlaps this class.'),
 '12':('message text no test reads','The engine-order path separator is uncovered and unasserted; the required branch probe has two paths and distinguishes it.'),
 '13':('message text no test reads','The executed undecided refusal is tested by status, so an empty message survives.'),
 '23':('missing oracle','Passing sameRank into the stated-relation list changes source.hints in its contradiction certificate and anchor selection on a placed case. Existing sameRank verdicts do not check certificate hint ownership; a changed valid drawing alone is not proof of a defect.'),
 '38':('missing oracle','The off-grid required refusal is executed but only its status is asserted. A fake conflict path survives where undecided has no paths.'),
 '39':('equivalent mutant','The non-contradiction union variants have no certificate field. Always reading placed.certificate therefore still gives undefined; contradictions retain the same certificate.'),
 '58':('untested branch','All executed rejected preferences are preference conflicts. Engine-only branches and undecided placements, which need the undecided reason, are absent.'),
 '61':('equivalent mutant','The prior successful solve supplies a feasible witness for all required source rows. Adding a preferred hint cannot make those rows inconsistent; source contradictions are therefore unreachable for a candidate. Preferred conflicts are branch outcomes.'),
 '62':('untested branch','The inequality replacement classifies engine-only conflicts and undecided candidates as contradiction. Neither partition is executed in selector tests.'),
 '63':('equivalent mutant','Like ID 61, the candidate cannot have a source contradiction after a successful required solve. Both the original and empty status comparison are false on reachable candidates.'),
 '65':('untested branch','The OR replacement changes engine-only branches with preferenceConflict false. Existing executed branches all have preferenceConflict true.'),
 '66':('equivalent mutant','Only branch outcomes define preferenceConflict; undecided and contradiction variants yield undefined. Dropping the status conjunct preserves truthiness on the declared union.'),
 '70':('untested branch','The semantic undecided reason arm is not executed for rejected preferences; engine-only and grid-uncertain probes reach it. This is a reason enum, not prose.'),
 '72':('untested branch','No rejected preference has undecided status in execution witnesses. That partition must return empty conflicts instead of its absent paths field.'),
 '74':('untested branch','Changing the undecided comparison affects the same absent preference partition, returning undefined rather than empty conflicts.'),
 '75':('untested branch','The empty conflict list for an undecided preferred candidate is uncovered. The midpoint with a half-grid target distinguishes the extra fake path.'),
}
review=json.loads((root/'review-candidates.json').read_text())
assert {m['id'] for m in review}==reasons.keys()
for m in review:m['classification'],m['reason']=reasons[m['id']]
(root/'survivors.json').write_text(json.dumps(review,indent=2)+'\n')
```

### `probe-setup.mjs`

```js
import fs from "node:fs/promises";
import ts from "typescript";
import { pathToFileURL } from "node:url";
import path from "node:path";
export const root = ".cache/test-strength/relation-selection";
export async function moduleOf(source) {
  const js = ts
    .transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.ES2022,
        target: ts.ScriptTarget.ES2022,
      },
    })
    .outputText.replace(
      /from "(\.\/[^\"]+)"/g,
      (_, s) => `from "${pathToFileURL(path.resolve("dist/layout", s)).href}"`,
    );
  return import(
    `data:text/javascript;base64,${Buffer.from(js).toString("base64")}`
  );
}
const input = {
  boxes: { a: [0, 0, 40, 20], b: [80, 80, 40, 20] },
  direction: "down",
  lanes: [],
  pins: [],
  sameRank: [],
  rankGap: 64,
  crossGap: 32,
};
const hint = (h) => ({
  strength: "required",
  origin: "stated",
  path: "layout.hints[0]",
  ...h,
});
const align = hint({
  kind: "align",
  nodes: ["a", "b"],
  same: "x",
  anchor: "start",
});
const pinned = {
  ...input,
  pins: [
    { node: "a", at: [20, 10], path: "pins.a" },
    { node: "b", at: [100, 90], path: "pins.b" },
  ],
};
const midpoint = {
  ...input,
  boxes: {
    a: [0, 0, 40, 20],
    b: [40, 80, 40, 20],
    c: [80 + 1 / 64, 160, 40, 20],
  },
  pins: [
    { node: "a", at: [20, 10], path: "pins.a" },
    { node: "c", at: [100 + 1 / 64, 170], path: "pins.c" },
  ],
};
const branch = {
  ...input,
  boxes: { a: [0, 0, 40, 20], c: [100, 0, 40, 20], d: [148, 0, 40, 20] },
  pins: [
    { node: "c", at: [120, 10], path: "pins.c" },
    { node: "d", at: [168, 10], path: "pins.d" },
  ],
};
export const cases = [
  [
    "same rank contradiction",
    pinned,
    [hint({ kind: "sameRank", nodes: ["a", "b"] })],
  ],
  [
    "required branch",
    branch,
    [
      hint({ kind: "sameRank", nodes: ["a", "c"], path: "layout.hints[1]" }),
      hint({
        kind: "relation",
        node: "a",
        of: "c",
        side: "right",
        gap: 0,
        exact: true,
      }),
    ],
  ],
  [
    "preferred branch",
    branch,
    [
      hint({ kind: "sameRank", nodes: ["a", "c"], path: "layout.hints[1]" }),
      hint({
        kind: "relation",
        node: "a",
        of: "c",
        side: "right",
        gap: 0,
        exact: true,
        strength: "preferred",
      }),
    ],
  ],
  ["empty", input, []],
  ["required align", input, [align]],
  ["preferred align", input, [{ ...align, strength: "preferred" }]],
  ["required contradiction", pinned, [align]],
  ["preferred conflict", pinned, [{ ...align, strength: "preferred" }]],
  [
    "preferred undecided",
    midpoint,
    [
      hint({
        kind: "between",
        node: "b",
        of: ["a", "c"],
        axes: ["x"],
        at: [1, 2],
        strength: "preferred",
      }),
    ],
  ],
  [
    "required undecided",
    midpoint,
    [
      hint({
        kind: "between",
        node: "b",
        of: ["a", "c"],
        axes: ["x"],
        at: [1, 2],
      }),
    ],
  ],
  ["same rank", input, [hint({ kind: "sameRank", nodes: ["a", "b"] })]],
];
export function run(module, c) {
  try {
    return module.selectRelations(structuredClone(c[1]), structuredClone(c[2]));
  } catch (e) {
    return { error: e.name, message: e.message, data: e.data };
  }
}
if (process.argv[1]?.endsWith("probe-setup.mjs")) {
  const source = await fs.readFile("src/layout/relation-selection.ts", "utf8");
  const module = await moduleOf(source);
  for (const c of cases) console.log(c[0], JSON.stringify(run(module, c)));
}
```

### `probes.mjs`

```js
import fs from "node:fs/promises";
import assert from "node:assert/strict";
import { root, moduleOf, cases, run } from "./probe-setup.mjs";
const report = JSON.parse(await fs.readFile(`${root}/mutation.json`, "utf8"));
const [file, data] = Object.entries(report.files)[0];
const original = await moduleOf(data.source);
const outcomes = cases.map((c) => run(original, c));
for (const [i, c] of cases.entries()) {
  const o = outcomes[i];
  if (
    c[0].startsWith("required ") &&
    ["branch", "contradiction", "undecided"].some((s) => c[0].endsWith(s))
  )
    assert.equal(o.data.status, c[0].slice(9), c[0]);
  else if (c[0] === "same rank contradiction") {
    assert.equal(o.data.status, "contradiction");
  } else {
    assert.equal(o.error, undefined, c[0]);
    assert(o.boxes.a, c[0]);
  }
  if (c[0] === "preferred conflict")
    assert.equal(o.unsupported[0].reason, "contradiction");
  if (c[0] === "preferred branch") {
    assert.equal(o.unsupported[0].reason, "undecided");
    assert(o.unsupported[0].conflicts.length);
  }
  if (c[0] === "preferred undecided") {
    assert.equal(o.unsupported[0].reason, "undecided");
    assert.deepEqual(o.unsupported[0].conflicts, []);
  }
}
function offset(p) {
  return (
    data.source
      .split("\n")
      .slice(0, p.line - 1)
      .reduce((n, s) => n + s.length + 1, 0) +
    p.column -
    1
  );
}
const observations = [];
for (const m of data.mutants.filter((m) =>
  ["Survived", "NoCoverage"].includes(m.status),
)) {
  const changed =
    data.source.slice(0, offset(m.location.start)) +
    (m.mutatorName === "ArrowFunction" ? m.replacement : `(${m.replacement})`) +
    data.source.slice(offset(m.location.end));
  const mutant = await moduleOf(changed);
  const differences = cases.flatMap((c, i) => {
    const actual = run(mutant, c);
    return JSON.stringify(actual) === JSON.stringify(outcomes[i])
      ? []
      : [{ case: c[0], expected: outcomes[i], actual }];
  });
  observations.push({ file, id: m.id, differences });
}
assert.deepEqual(
  observations
    .filter((o) => !o.differences.length)
    .map((o) => o.id)
    .sort(),
  ["39", "61", "63", "66"],
);
assert.equal(
  observations.reduce((n, o) => n + o.differences.length, 0),
  30,
);
await fs.writeFile(
  `${root}/probes.json`,
  JSON.stringify({ originalCases: cases.length, observations }, null, 2) + "\n",
);
console.log(
  JSON.stringify({
    originalCases: cases.length,
    distinguished: observations.filter((o) => o.differences.length).length,
    notDistinguished: observations
      .filter((o) => !o.differences.length)
      .map((o) => o.id),
    differences: observations.reduce((n, o) => n + o.differences.length, 0),
  }),
);
```

## Validation

Build, typecheck and lint passed. Related fast tests passed 608 tests in 54 files
(6.15 seconds final; 6.12 seconds before documentation). Report-extracted replays reproduce counts, classes, all 221 hashes,
execution witnesses and observations. All eleven prior mutation recounts remain
unchanged. Formatting, local evidence links, the 500-line evidence limit and
`git diff --check` passed. Full verification is not due in iteration 7; iteration
6 passed it. No affected sketch scorer, drawing change, pictures or browser tests.
The overall research remains unfinished: remaining relation modules, cheaper
mutation modes, controlled interactions and the final summary/recommendation
remain pending.
