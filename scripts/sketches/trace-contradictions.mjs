import { deepStrictEqual } from "node:assert";
import { mkdirSync, writeFileSync } from "node:fs";
import { format } from "prettier";
import { layout, fontTableMeasurer } from "../../dist/layout/index.js";
import { elkEngine } from "../../dist/layout/elk.js";
import { dagreEngine } from "../../dist/layout/dagre.js";
import { buildProblem } from "../../dist/layout/build-problem.js";
import { asPlacer } from "../../dist/layout/legacy.js";
import { place } from "../../dist/layout/place.js";
import { sketchConflicts } from "../../dist/layout/sketch-conflicts.js";
import { sketchPlacements } from "../../dist/layout/relations/sketch-placement.js";
import { jointSketchProblem } from "../../dist/layout/relations/joint-preferences.js";
import { rankTick } from "../../dist/layout/relations/sketch-ranks.js";
import { mergeUnsupportedHints } from "../../dist/layout/hints.js";
import { bookMaps, sketchSource } from "../comparison/maps.mjs";

const [destination = "docs/evidence/sketches/contradictions"] =
  process.argv.slice(2);
const code = (value) => `\`${value}\``;
const list = (values) => values.map(code).join(" → ");
const canonical = (values) =>
  [...new Set(values.map((value) => JSON.stringify(value)))].sort();
async function writeReport(path, lines) {
  writeFileSync(
    path,
    await format(lines.join("\n") + "\n", { parser: "markdown" }),
  );
}
const summary = [
  "| Engine | Map | Order records | Rank-group records | Affected pins | Callback diagnostics |",
  "| --- | --- | ---: | ---: | ---: | ---: |",
];

for (const [engineName, engine] of [
  ["elk", elkEngine],
  ["dagre", dagreEngine],
]) {
  mkdirSync(`${destination}/${engineName}`, { recursive: true });
  for (const { id, manual, note } of bookMaps()) {
    const source = sketchSource(manual);
    const problem = buildProblem(source, fontTableMeasurer.measure);
    const outcome = await place(problem, asPlacer(engine));
    if (outcome.kind !== "placed") throw new Error(`${id}: ${outcome.kind}`);
    const rows = new Map();
    const traced = [];
    const rankAxis = source.direction === "right" ? 0 : 1;
    const ranks = new Map(
      problem.constraints.flatMap((hint) =>
        hint.kind === "pin"
          ? [[hint.node, rankTick(hint.position[rankAxis])]]
          : [],
      ),
    );
    const record = (proposal) => (relation, cycle) => {
      const translated = sketchConflicts(problem);
      translated.record(relation, cycle);
      traced.push(...translated.hints);
      const row = {
        proposal,
        id: relation.id,
        kind: relation.id.startsWith("sketch.rank.")
          ? "rank group"
          : ranks.get(relation.from) === ranks.get(relation.to)
            ? "within-rank order"
            : "between-rank order",
        from: relation.from,
        to: relation.to,
        pins: translated.hints.map((hint) => hint.path),
        cycle,
        conflicts: translated.hints[0].conflicts,
      };
      rows.set(JSON.stringify(row), row);
    };
    sketchPlacements(problem, outcome.result, record("existing"));
    jointSketchProblem(problem, outcome.result, record("joint"));
    const reported = [];
    await layout(source, engine, {
      onUnsupportedHints: (hints) =>
        reported.push(
          ...hints.filter(
            (hint) => hint.kind === "pin" && hint.reason === "contradiction",
          ),
        ),
    });
    // The trace must cover exactly the diagnostics delivered at the public boundary.
    deepStrictEqual(
      canonical(mergeUnsupportedHints(traced)),
      canonical(reported),
      `${engineName}/${id}`,
    );
    const pairs = [...rows.values()];
    const pins = new Set(reported.map((hint) => hint.path)).size;
    const count = (kind) =>
      pairs.filter((row) => row.kind.endsWith(kind)).length;
    summary.push(
      `| ${engineName} | [${id}](${engineName}/${id}.md) | ${count("order")} | ${count("rank group")} | ${pins} | ${reported.length} |`,
    );
    const lines = [
      `# Dropped sketch pairs: ${id}, ${engineName}`,
      "",
      ...(note ? [note, ""] : []),
      `${pairs.length} distinct pair/cycle records; ${pins} affected pins; ${reported.length} callback diagnostics.`,
      "",
      "| Proposal | Relation | Kind | From | To | Affected pin paths | Checked cycle | Callback conflicts |",
      "| --- | --- | --- | --- | --- | --- | --- | --- |",
      ...pairs.map(
        (row) =>
          `| ${row.proposal} | ${code(row.id)} | ${row.kind} | ${code(row.from)} | ${code(row.to)} | ${list(row.pins)} | ${list(row.cycle)} | ${list(row.conflicts)} |`,
      ),
      ...(pairs.length ? [] : ["", "No sketch pairs were dropped."]),
      "",
    ];
    await writeReport(`${destination}/${engineName}/${id}.md`, lines);
  }
}
await writeReport(`${destination}/summary.md`, summary);
console.log(summary.join("\n"));
