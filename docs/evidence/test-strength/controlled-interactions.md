# Controlled hint-pair experiment

Measured on 5 December 2026. This completes the author's bounded experiment
for the seven kind pairs absent from the existing placement-test inventory.
Before: **0 controlled pairs / cells**, alongside **110/448** nominal cells
reached by existing tests. After: **7 pairs / 112 controlled cells**. This is
research execution, not 112 new regression-test cells; existing coverage stays
110/448. All four mutation groups and 396 manual mutant reviews are unchanged.

## Method

One three-node source map per pair, rotated for down/right, with both built-in
engines and all four preferred/required strength combinations:
`7 × 2 × 2 × 4 = 112`. Each cell runs no hints, A only, B only, and A+B:
**448 layout attempts**. Singles use the exact same nodes, edges, scenario,
direction and engine as their paired case. No mocks, sketch pins, explicit
width or strict mode are supplied. Natural-width layout is followed by
`refine(fontTableMeasurer)` and the independent `check(source, drawing)`.

The sameRank+side fixture forks A→B and A→C, with B/C sharing a rank.
The other fixtures form A→B→C. Free applies to AB; side requests AB's source
port on bottom (down) or right (right). Align centres all three nodes across
the reading axis. Between centres B halfway between A/C on the reading axis;
equalSpacing orders A/B/C on that axis. All node labels have equal dimensions.
The side choices agree with ordinary forward routing. These are compatible
controls, not adversarial port, ordering, lane or grid-parity cases.

A comparison is available only when both singles and A+B return a drawing.
For each hint, compare its own `holds` verdict and sorted diagnostic reasons
against its single-hint result. Match by source index within each run, then
by A/B identity across runs; adding A must not make B's shifted path look like
a change. Raw paths, messages, errors and full reports are retained. A newly
refused pair means both singles returned but A+B refused. Refusals already
present in a single are reported separately, never treated as preservation.

Each returned drawing also passes resolved schema and reference validation;
refinement retains node geometry and no input map is mutated. The harness
rethrows schema/assertion errors instead of counting them as layout refusals.

## Results

| Hint pair           | Cells | Returned / comparable | Existing capability refusals | Changed cells | New refusals | Hard cases |
| ------------------- | ----: | --------------------: | ---------------------------: | ------------: | -----------: | ---------: |
| sameRank + side     |    16 |                    12 |                            4 |             0 |            0 |          0 |
| free + align        |    16 |                    16 |                            0 |             0 |            0 |          0 |
| free + between      |    16 |                    16 |                            0 |             0 |            0 |          0 |
| free + equalSpacing |    16 |                    16 |                            0 |             0 |            0 |          0 |
| side + align        |    16 |                    12 |                            4 |             0 |            0 |          0 |
| side + between      |    16 |                    12 |                            4 |             0 |            0 |          0 |
| side + equalSpacing |    16 |                    12 |                            4 |             0 |            0 |          0 |
| Total               |   112 |                    96 |                           16 |             0 |            0 |          0 |

All sixteen paired refusals name Dagre's unsupported required side constraint,
as does that hint alone. The remaining hint has no paired drawing to compare
in these cells. Among the **192 comparable hint outcomes**, there are zero
verdict changes and zero diagnostic-reason changes. All 144 non-free outcomes
hold; the 48 free outcomes are **unknown**, not true. No required drawing
verdict is false. Sixteen preferred Dagre side outcomes hold geometrically
while still reported unsupported: diagnostic application and satisfaction
are distinct questions. All other comparable outcomes have no diagnostics.

No unexpected refusal or hard drawing defect was observed. This experiment
does not demonstrate a new production bug. In particular, the free checker
cannot observe exclusion from ranking, so unchanged null verdicts and empty
diagnostics do not prove free behavior survived composition. Geometry hashes
are retained for replay, not compared between singles and pairs: adding a
working hint can legitimately move nodes or change routes.

## Limits and recommendation

The bounded design fixes A+B source order, natural width, equal node sizes,
one side/end and one scenario. It adds no controlled book-sketch cases and
makes no claim about conflicting hints, returned geometry preservation,
conditional preferred drops, narrow layouts or reverse source order. Those
remain follow-up coverage, as permitted by the author's wrap-up limit.
The existing [test execution inventory](interactions.md) stays separate.

Use this clean control set as a starting point for mixed-hint fast-check
properties. Add an oracle for free's rank-exclusion contract before claiming
its preservation; then vary source order, port sides, sizes and competing
preferences. Exercise MC/DC pairs for compound dispatch and selection guards
alongside those properties. No tests, CI thresholds or production code change
here. No implementation drawing changes, scorer runs or pictures are needed.

## Reproduction and validation

Save the complete script below as
`.cache/test-strength/controlled-interactions/run.mjs`, then run from the root:

```sh
npm run build
node .cache/test-strength/controlled-interactions/run.mjs
```

The first run took **3.90 seconds**, excluding the build. Raw per-cell inputs,
four outcome reports, full checker reports, errors, drawing hashes, all source
and unit-test hashes, timing and summary stay in the ignored cache folder.
The replay command accepts a separate output folder as its first argument.
The script extracted from this report took **4.11 seconds** and reproduced
all **562 JSON files** exactly, excluding timing. All **473 source/test hashes**
remain unchanged. Recounting the 32 mutation modules still gives 2,154 killed,
42 timed out, 364 survived, 32 uncovered and six runner errors; every recorded
source matches. Existing placement inventory counts, witnesses and hashes also
match their earlier recorded run.

`npm run typecheck` and `npm run lint` passed.
`npx vitest related src/layout/place-with-hints.ts src/layout/stages/hints.ts src/layout/stages/refine.ts --run`
passed **794 fast tests in 75 files (7.27 seconds)**. No browser tests ran.
Full verify is not due in iteration 4; iteration 3 passed it with the explicit
60-second unit budget. The overall research is still pending final survivor
assertion sampling and the readable summary/recommendation; no DONE yet.

```js
import { mkdirSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { SourceMapSchema, ResolvedMapSchema } from "../../../dist/schema.js";
import {
  layout,
  refine,
  check,
  fontTableMeasurer,
  validateReferences,
} from "../../../dist/layout/index.js";
import { dagreEngine } from "../../../dist/layout/dagre.js";
import { elkEngine } from "../../../dist/layout/elk.js";

const root = ".cache/test-strength/controlled-interactions";
const output = process.argv[2] ?? `${root}/first`;
mkdirSync(output, { recursive: true });
const pairs = [
  ["sameRank", "side"],
  ["free", "align"],
  ["free", "between"],
  ["free", "equalSpacing"],
  ["side", "align"],
  ["side", "between"],
  ["side", "equalSpacing"],
];
const strengths = ["preferred", "required"];
const hash = (value) => createHash("sha256").update(value).digest("hex");
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`],
  );
}
const inputs = [
  ...files("src").filter((p) => p.endsWith(".ts")),
  ...files("test/unit").filter((p) => p.endsWith(".test.ts")),
].sort();
const hashes = () =>
  Object.fromEntries(inputs.map((p) => [p, hash(readFileSync(p))]));
const before = hashes();
writeFileSync(`${output}/hashes.json`, JSON.stringify(before, null, 2) + "\n");

function source(pair, direction, hints) {
  const fork = pair[0] === "sameRank";
  return SourceMapSchema.parse({
    format: 3,
    id: "interaction",
    title: "Hint interaction",
    direction,
    layers: { service: { label: "Service" } },
    nodes: Object.fromEntries(
      ["a", "b", "c"].map((id) => [
        id,
        { label: id.toUpperCase(), layer: "service" },
      ]),
    ),
    edges: fork
      ? { ab: { from: "a", to: "b" }, ac: { from: "a", to: "c" } }
      : { ab: { from: "a", to: "b" }, bc: { from: "b", to: "c" } },
    scenarios: [
      {
        id: "all",
        label: "All",
        steps: [
          {
            id: "show",
            title: "Show",
            text: "",
            show: ["a", "b", "c"],
            edges: fork ? ["ab", "ac"] : ["ab", "bc"],
          },
        ],
      },
    ],
    layout: { hints },
  });
}
function hint(kind, strength, direction) {
  const axis = direction === "down" ? "y" : "x";
  const values = {
    sameRank: { nodes: ["b", "c"] },
    free: { edge: "ab" },
    side: {
      edge: "ab",
      end: "from",
      side: direction === "down" ? "bottom" : "right",
    },
    align: {
      nodes: ["a", "b", "c"],
      same: axis === "y" ? "x" : "y",
      anchor: "centre",
    },
    between: { node: "b", of: ["a", "c"], axes: [axis], at: [1, 2] },
    equalSpacing: { nodes: ["a", "b", "c"], axis },
  };
  return { kind, ...values[kind], strength };
}
// Only the hint's own verdict and diagnostic reason define preservation.
// Path indices and human-readable text are retained raw, not compared as identity.
async function run(map, engine) {
  const serialized = JSON.stringify(map);
  const diagnostics = [];
  let result;
  try {
    const raw = await layout(map, engine, {
      onUnsupportedHints: (hs) => diagnostics.push(...hs),
    });
    const drawing = refine(raw, fontTableMeasurer);
    ResolvedMapSchema.parse(drawing);
    validateReferences(drawing);
    const report = check(map, drawing);
    assert.deepEqual(raw.nodes, drawing.nodes);
    const outcomes = map.layout.hints.map((h, index) => {
      const path = `layout.hints[${index}]`;
      const verdict = report.constraints.find((c) => c.path === path);
      assert.ok(verdict, path);
      return {
        kind: h.kind,
        strength: h.strength,
        holds: verdict.holds,
        reasons: diagnostics
          .filter((d) => d.path === path)
          .map((d) => d.reason ?? "unsupported")
          .sort(),
      };
    });
    result = {
      status: "returned",
      outcomes,
      diagnostics,
      report,
      drawingHash: hash(JSON.stringify(drawing)),
    };
  } catch (e) {
    // Harness/schema/assertion failures are never counted as layout refusals.
    if (!e.kind) throw e;
    result = {
      status: e.kind,
      error: { name: e.name, message: e.message, data: { ...e } },
      diagnostics,
    };
  }
  assert.equal(JSON.stringify(map), serialized, "source changed");
  return result;
}
const rows = [];
const started = performance.now();
for (const pair of pairs)
  for (const [engineName, engine] of [
    ["dagre", dagreEngine],
    ["elk", elkEngine],
  ])
    for (const direction of ["down", "right"])
      for (const sa of strengths)
        for (const sb of strengths) {
          const a = hint(pair[0], sa, direction),
            b = hint(pair[1], sb, direction);
          const key = `${pair.join("-")}/${engineName}/${direction}/${sa}-${sb}`;
          const maps = [[], [a], [b], [a, b]].map((hs) =>
            source(pair, direction, hs),
          );
          const results = [];
          for (const map of maps) results.push(await run(map, engine));
          const [plain, onlyA, onlyB, both] = results;
          assert.equal(plain.status, "returned");
          const comparable = [onlyA, onlyB, both].every(
            (r) => r.status === "returned",
          );
          const changes = comparable
            ? [onlyA, onlyB].map((r, i) => ({
                kind: pair[i],
                verdict: r.outcomes[0].holds !== both.outcomes[i].holds,
                diagnostic:
                  JSON.stringify(r.outcomes[0].reasons) !==
                  JSON.stringify(both.outcomes[i].reasons),
              }))
            : [];
          const row = {
            key,
            pair,
            engine: engineName,
            direction,
            strengths: [sa, sb],
            statuses: results.map((r) => r.status),
            comparable,
            changes,
            jointHard: both.status === "returned" ? both.report.hard : null,
            requiredMisses:
              both.status === "returned"
                ? both.outcomes.filter(
                    (o) => o.strength === "required" && o.holds === false,
                  ).length
                : null,
            newRefusal:
              both.status !== "returned" &&
              onlyA.status === "returned" &&
              onlyB.status === "returned",
          };
          rows.push(row);
          const dir = `${output}/${key}`;
          mkdirSync(dir, { recursive: true });
          writeFileSync(
            `${dir}/inputs.json`,
            JSON.stringify(maps, null, 2) + "\n",
          );
          for (const [i, name] of [
            "plain",
            "only-a",
            "only-b",
            "both",
          ].entries())
            writeFileSync(
              `${dir}/${name}.json`,
              JSON.stringify(results[i], null, 2) + "\n",
            );
        }
assert.deepEqual(hashes(), before);
const count = (predicate) => rows.filter(predicate).length;
const totals = (subset) => ({
  cells: subset.length,
  returned: subset.filter((r) => r.statuses[3] === "returned").length,
  comparable: subset.filter((r) => r.comparable).length,
  changedCells: subset.filter((r) =>
    r.changes.some((c) => c.verdict || c.diagnostic),
  ).length,
  verdictChanges: subset.flatMap((r) => r.changes).filter((c) => c.verdict)
    .length,
  diagnosticChanges: subset
    .flatMap((r) => r.changes)
    .filter((c) => c.diagnostic).length,
  newRefusals: subset.filter((r) => r.newRefusal).length,
  hardCases: subset.filter((r) => r.jointHard > 0).length,
});
const summary = {
  ...totals(rows),
  attempts: rows.length * 4,
  requiredMisses: rows.reduce((n, r) => n + (r.requiredMisses ?? 0), 0),
  pairCounts: pairs.map((pair) => ({
    pair,
    ...totals(rows.filter((r) => r.pair.join() === pair.join())),
  })),
  statusCounts: Object.fromEntries(
    [...new Set(rows.map((r) => r.statuses[3]))]
      .sort()
      .map((s) => [s, count((r) => r.statuses[3] === s)]),
  ),
  rows,
};
writeFileSync(
  `${output}/summary.json`,
  JSON.stringify(summary, null, 2) + "\n",
);
writeFileSync(
  `${output}/timing.json`,
  JSON.stringify({ seconds: (performance.now() - started) / 1000 }) + "\n",
);
console.log(JSON.stringify({ ...summary, rows: undefined }, null, 2));
```
