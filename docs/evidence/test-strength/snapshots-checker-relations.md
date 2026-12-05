# Checker and relation survivor assertion sample

Measured on 5 December 2026. This completes the bounded survivor sampling
requested for the wrap-up. Eight deliberately selected assertion sites extend
[the first sample](snapshots.md) and [composition sample](snapshots-composition.md)
to **26 sites across all four mutation groups**. This is a diagnostic sample,
not a random estimate of assertion quality. Production code, tests, thresholds
and weekly mutation settings are unchanged.

## Baseline and scope

The syntax scan still covers 220 files (211 fast, nine slow): 146 numeric
`toBe` sites, 108 literal-object equalities, 432 literal-array equalities,
25 `toBeCloseTo` calls, 55 synchronous properties and no snapshot matchers.
All 220 hashes match the preceding scan. A fresh recount of the 19 baseline
reports matches all 32 recorded sources: 2,154 killed, 42 timed out, 364 survived,
32 uncovered and six inconclusive runner errors. All 396 undetected mutants
already have manual reviews; this sample adds no mutation run or score gain.

The replay selects three previously reviewed survivors: node-overlap mutant 28
(untested vertical equality boundary), and proof-source mutants 4 and 5
(missing nonempty lane-preservation oracle). Their existing classifications
stand. None is explained by pinning an exact value instead of a property.
Other checker/relation survivors are outside this replay; the complete manual
reviews remain in their respective mutation reports.

## Eight additional assertion sites

Paths below are under `test/unit/`. Each row counts one assertion site, even
when its surrounding test loops over multiple inputs. Some matchers and
variable comparisons are outside the literal-only syntax scan.

| Assertion                                  | Contract checked                                      | Finding against the selected survivors                                                                                                                      |
| ------------------------------------------ | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `report/node-overlaps.test.ts:30`          | Eight cases have the expected overlap count           | Useful multiplicity examples. Only width reaches exact tolerance; mutant 28 changes height equality.                                                        |
| `report/node-overlaps.test.ts:33`          | Partial overlap has the expected intersection box     | Correct independent geometry example. A single deep overlap cannot check every boundary. Keep it.                                                           |
| `report/node-overlaps.test.ts:50`          | Translation preserves pair identities                 | Useful metamorphic property. Integer inputs cannot reach the fractional height boundary; even adding that boundary leaves the mutant translation-invariant. |
| `report/node-overlaps.test.ts:51`          | Translation preserves intersection dimensions         | Same limitation: both calls can repeat the same wrong classification. Add an independent overlap predicate alongside this property.                         |
| `relations/stated-certificate.test.ts:195` | Recorded source fields and policy match the input     | Useful format/preservation contract. Empty lanes leave the lane mapping unexercised; both erasure mutants return the expected empty list.                   |
| `relations/stated-certificate.test.ts:214` | Certificate survives JSON serialization               | Useful serialization contract. Round-trip equality cannot establish that a populated source record was preserved correctly.                                 |
| `relations/stated-certificate.test.ts:271` | Mutating caller pins does not alter recorded pins     | Useful detachment check; it does not inspect lane ids or member order. Retain it and extend the input/output coverage.                                      |
| `relations/stated-certificate.test.ts:272` | Mutating accepted hints does not alter recorded hints | Useful detachment check for a different field. The same test has no populated lanes to mutate or compare.                                                   |

No sampled assertion needs deletion on this evidence. Exact expected geometry
and source objects express valid contracts. The gaps are input partitions and
unread output fields; changing matcher style alone would leave them open.

## Replay observations and limits

For overlap mutant 28, both original and mutant pass all eight existing count
vectors and the existing exact intersection vector: nine checks per
implementation. Five translations (-500, -1, 0, 1, 500) of a new exact vertical
boundary all preserve pair identities and dimensions in both implementations.
Yet the original independently expected result is empty, and the mutant emits
one overlap in all five. These translations use the property's translation
domain but deliberately extend its box domain to fractional coordinates. This
is a deterministic illustration, not a rerun of its random cases.

For proof-source mutants 4 and 5, the empty-lane source equals the original,
round-trips through JSON, and retains detached pins and hints after caller
mutation. Three populated-lane controls vary member order and lane count.
All **six mutant/control comparisons** corrupt recorded lanes while retaining
pins, hints and JSON round-trip equality. The original matches independently
projected lane ids and member arrays in every case. This isolates the source
payload read by the four sampled certificate assertions; it does not inject
mutants through the full solver or rerun those complete tests. Stryker's
recorded survivor status supplies the full-suite outcome. No public certificate
exploit or new production defect is claimed.

The follow-up should preserve these examples and add fast-check properties:
independently compute intersections around both axis boundaries; preserve
nonempty lane ids, membership and order; detach every nested source array.
Use MC/DC for compound guards changed by that work. Keep test rewrites and CI
thresholds for the author's decision. These recommendations agree with the
[node-overlap review](checker-overlaps.md) and
[proof-source review](relation-proof-source.md).

## Reproduction

Install locked dependencies and run `npm run build`. Generate the two stored
Stryker reports using the linked mutation reports' commands; ids refer to those
recorded replacements and must be reviewed again for a newly generated report.
Run the [syntax scan](snapshots.md#reproduce-the-scan) and compare its hashes.
Save the following script at
`.cache/test-strength/snapshots/checker-relation-sample.mjs`, then run:

```sh
node .cache/test-strength/snapshots/audit.mjs .cache/test-strength/snapshots/iteration-5-after.json
node .cache/test-strength/snapshots/checker-relation-sample.mjs .cache/test-strength/snapshots/checker-relation-after.json
```

The script checks source equality against the stored reports, survivor status,
original expected results, and SHA-256 hashes of both sources and sampled tests.
Its JSON records every boundary and populated-lane comparison. Before/after
outputs must match exactly. Raw scans, probes, manual sample and check logs
stay in `.cache/test-strength/snapshots/`; none are committed.

```js
import fs from "node:fs";
import assert from "node:assert/strict";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import ts from "typescript";
const root = ".cache/test-strength/snapshots";
const read = (p) => JSON.parse(fs.readFileSync(p));
const overlapFile = "src/layout/stages/node-overlaps.ts";
const proofFile = "src/layout/relations/stated-proof-source.ts";
const files = [
  overlapFile,
  proofFile,
  "test/unit/report/node-overlaps.test.ts",
  "test/unit/relations/stated-certificate.test.ts",
];
const hashes = Object.fromEntries(
  files.map((f) => [
    f,
    createHash("sha256").update(fs.readFileSync(f)).digest("hex"),
  ]),
);
async function load(folder, file, id) {
  const data = read(`.cache/test-strength/${folder}/mutation.json`).files[file];
  assert.equal(fs.readFileSync(file, "utf8"), data.source);
  let source = data.source;
  if (id !== undefined) {
    const m = data.mutants.find((m) => m.id === id);
    assert.equal(m.status, "Survived");
    const offset = (p) =>
      source
        .split("\n")
        .slice(0, p.line - 1)
        .reduce((n, l) => n + l.length + 1, 0) +
      p.column -
      1;
    source =
      source.slice(0, offset(m.location.start)) +
      m.replacement +
      source.slice(offset(m.location.end));
  }
  const base = pathToFileURL(
    path.resolve(file.replace(/^src\//, "dist/").replace(/\.ts$/, ".js")),
  );
  const js = ts
    .transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2023,
      },
    })
    .outputText.replace(
      /from (["'])(\.[^"']+)\1/g,
      (_, q, p) => `from ${q}${new URL(p, base).href}${q}`,
    );
  return import(
    "data:text/javascript;base64," + Buffer.from(js).toString("base64")
  );
}
const drawn = (boxes) => ({
  nodes: Object.fromEntries(
    Object.entries(boxes).map(([id, box]) => [id, { box }]),
  ),
});
const a = [0, 0, 64, 32];
const existing = [
  [[100, 0, 64, 32], 0],
  [[64, 0, 64, 32], 0],
  [[64, 32, 64, 32], 0],
  [[64 - 1 / 128, 0, 64, 32], 0],
  [[64 - 1 / 64, 0, 64, 32], 1],
  [[32, 16, 64, 32], 1],
  [[8, 8, 16, 16], 1],
  [[0, 0, 64, 32], 1],
];
const overlap = await load("checker-overlaps", overlapFile);
const changed = await load("checker-overlaps", overlapFile, "28");
for (const module of [overlap, changed]) {
  for (const [b, count] of existing)
    assert.equal(module.nodeOverlaps(drawn({ a, b })).length, count);
  assert.deepEqual(module.nodeOverlaps(drawn({ a, b: [32, 16, 64, 32] })), [
    { pair: ["a", "b"], box: [32, 16, 32, 16] },
  ]);
}
const boundary = [0, 32 - 1 / 128, 64, 32];
const translations = [-500, -1, 0, 1, 500].map((d) => {
  const moved = (b) => [b[0] + d, b[1] - d, b[2], b[3]];
  const values = [overlap, changed].map((module) => {
    const before = module.nodeOverlaps(drawn({ p: a, q: boundary }));
    const after = module.nodeOverlaps(
      drawn({ p: moved(a), q: moved(boundary) }),
    );
    assert.deepEqual(
      after.map((o) => o.pair),
      before.map((o) => o.pair),
    );
    assert.deepEqual(
      after.map((o) => o.box.slice(2)),
      before.map((o) => o.box.slice(2)),
    );
    return after;
  });
  assert.deepEqual(values[0], []);
  assert.equal(values[1].length, 1);
  return { d, original: values[0], mutant: values[1] };
});
// Same empty-lane input and required hints as stated-certificate.test.ts.
const input = {
  boxes: { a: [0, 0, 40, 20], b: [80, 0, 40, 20], c: [240, 0, 40, 20] },
  direction: "down",
  lanes: [],
  pins: [
    { node: "a", at: [20, 10], path: "layout.hints[1]" },
    { node: "c", at: [260, 10], path: "layout.hints[2]" },
  ],
  sameRank: [],
  rankGap: 64,
  crossGap: 32,
};
const hints = [
  {
    kind: "relation",
    node: "b",
    side: "right",
    of: "a",
    gap: 160,
    exact: false,
  },
  {
    kind: "relation",
    node: "c",
    side: "right",
    of: "b",
    gap: 64,
    exact: false,
  },
].map((h, i) => ({
  ...h,
  strength: "required",
  origin: "stated",
  path: `layout.hints[${i * 3}]`,
}));
const proof = await load("relation-proof-source", proofFile);
const expected = proof.proofSource(input, hints);
assert.deepEqual(expected.lanes, []);
const laneCases = [
  [{ id: "first", nodes: ["a", "b"], lead: 20, trail: 20 }],
  [{ id: "first", nodes: ["b", "a"], lead: 20, trail: 20 }],
  [
    { id: "first", nodes: ["a"], lead: 20, trail: 20 },
    { id: "second", nodes: ["b", "c"], lead: 20, trail: 20 },
  ],
];
const proofRows = [];
for (const id of ["4", "5"]) {
  const mutant = await load("relation-proof-source", proofFile, id);
  const i = structuredClone(input),
    h = structuredClone(hints);
  const source = mutant.proofSource(i, h);
  assert.deepEqual(source, expected);
  assert.deepEqual(JSON.parse(JSON.stringify(source)), source);
  i.pins[0].at = [99, 99];
  h[0].path = "changed";
  assert.deepEqual(source.pins, input.pins);
  assert.deepEqual(source.hints, hints);
  const cases = laneCases.map((lanes) => {
    const original = proof.proofSource({ ...input, lanes }, hints);
    const altered = mutant.proofSource({ ...input, lanes }, hints);
    assert.deepEqual(
      original.lanes,
      lanes.map(({ id, nodes }) => ({ id, nodes })),
    );
    assert.notDeepEqual(altered.lanes, original.lanes);
    // JSON round-trip and pin/hint checks still pass on corrupted records.
    assert.deepEqual(JSON.parse(JSON.stringify(altered)), altered);
    assert.deepEqual(altered.pins, input.pins);
    assert.deepEqual(altered.hints, hints);
    return { lanes, original: original.lanes, mutant: altered.lanes };
  });
  proofRows.push({ id, cases });
}
const result = {
  hashes,
  additionalSites: 8,
  totalSampledSites: 26,
  sampledSurvivors: 3,
  existingOverlapVectorsPerImplementation: 9,
  translatedBoundaryComparisons: translations.length,
  emptyLaneComparisons: proofRows.length,
  populatedLaneComparisons: proofRows.reduce((n, r) => n + r.cases.length, 0),
  translations,
  proofRows,
};
fs.writeFileSync(process.argv[2], JSON.stringify(result, null, 2) + "\n");
console.log(
  JSON.stringify(
    Object.fromEntries(
      Object.entries(result).filter(
        ([k]) => !["hashes", "translations", "proofRows"].includes(k),
      ),
    ),
  ),
);
```

## Validation

Before this change: 18 assertion sites sampled across two groups; no dedicated
checker/relation assertion sample. Afterwards: 26 sites across four groups,
with three reviewed survivors replayed. Mutation outcomes and all scanned test
hashes are unchanged. No drawing or sketch score can change, so no pictures,
sketch scorers or browser tests apply. Full verification is not due in
iteration 5; iteration 3 passed it with an explicit 60-second unit budget.
Typecheck, lint and 907 related fast tests across 84 files passed (7.61 s).
Report-extracted replay, all 220 scan hashes, all 32 mutation source checks,
Prettier, evidence links/line limits and `git diff --check` passed.
The README rewrite and final author recommendation remain for the next iteration.
