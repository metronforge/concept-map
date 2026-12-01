import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { format } from "prettier";
import { fontTableMeasurer as measurer } from "../../dist/layout/measure.js";
import { elkEngine } from "../../dist/layout/elk.js";
import { dagreEngine } from "../../dist/layout/dagre.js";
import { resolveExistingAtWidth } from "../../dist/layout/layout.js";
import { selectSketch } from "../../dist/layout/select-sketch.js";
import { resolvedBends } from "../../dist/layout/sketch-bends.js";
import { bookMaps, sketchSource } from "../comparison/maps.mjs";
import { traceProposal } from "./selection-proposal.mjs";

const [destination = "docs/evidence/sketches/selection"] =
  process.argv.slice(2);
const rows = [],
  summaries = [];
const number = (value) =>
  Number.isInteger(value) ? value : Number(value.toFixed(2));
for (const [engineName, engine] of [
  ["elk", elkEngine],
  ["dagre", dagreEngine],
]) {
  for (const widthEm of [undefined, 39]) {
    let selected = 0;
    for (const { id, manual } of bookMaps()) {
      const source = sketchSource(manual);
      const existing = await resolveExistingAtWidth(source, engine, measurer, {
        widthEm,
      });
      assert.ok(existing.sketch, `${engineName}/${id}: missing natural start`);
      const { problem, original } = existing.sketch;
      const { choice } = selectSketch(
        source,
        problem,
        original,
        existing.resolved,
        measurer,
        {
          widthEm,
          maxBends:
            widthEm === undefined
              ? resolvedBends(existing.resolved)
              : undefined,
        },
      );
      const rejection = traceProposal(source, problem, original, widthEm);
      assert.equal(
        rejection !== null,
        choice.reason === "proposal-rejected",
        `${engineName}/${id}/${widthEm}`,
      );
      if (choice.variant === "joint") {
        selected++;
        continue;
      }
      const detail =
        rejection?.detail ??
        (choice.measures.length ? choice.measures : ["pinDistance", "bends"])
          .map(
            (key) =>
              `${key}: ${number(choice.existing[key])} → ${number(choice.joint[key])}`,
          )
          .join("; ");
      rows.push({
        engine: engineName,
        width: widthEm ?? "natural",
        id,
        reason: rejection?.reason ?? choice.reason,
        detail,
      });
    }
    summaries.push({
      engine: engineName,
      width: widthEm ?? "natural",
      selected,
    });
  }
}
const reasons = [...new Set(rows.map((row) => row.reason))].sort();
const summary = [
  "| Engine | Width | Joint selections | " + reasons.join(" | ") + " |",
  "| --- | --- | ---: | " + reasons.map(() => "---:").join(" | ") + " |",
  ...summaries.map(
    ({ engine, width, selected }) =>
      `| ${engine} | ${width} | ${selected}/23 | ${reasons.map((reason) => rows.filter((row) => row.engine === engine && row.width === width && row.reason === reason).length).join(" | ")} |`,
  ),
];
const lines = [
  "# Joint proposals that were not selected",
  "",
  ...summary,
  "",
  "| Engine | Width | Map | Reason | Decisive checks (before → proposal) |",
  "| --- | --- | --- | --- | --- |",
  ...rows.map(
    ({ engine, width, id, reason, detail }) =>
      `| ${engine} | ${width} | ${id} | ${reason} | ${detail.replaceAll("|", "\\|")} |`,
  ),
  "",
];
assert.equal(
  rows.length + summaries.reduce((sum, row) => sum + row.selected, 0),
  92,
);
mkdirSync(destination, { recursive: true });
writeFileSync(
  `${destination}/rejections.md`,
  await format(lines.join("\n"), { parser: "markdown" }),
);
console.log(summary.join("\n"));
