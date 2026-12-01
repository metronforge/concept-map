import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { format } from "prettier";
import { fontTableMeasurer as measurer } from "../../dist/layout/measure.js";
import { elkEngine } from "../../dist/layout/elk.js";
import { dagreEngine } from "../../dist/layout/dagre.js";
import { resolveExistingAtWidth } from "../../dist/layout/layout.js";
import { selectSketch } from "../../dist/layout/select-sketch.js";
import { jointSketchPlacement } from "../../dist/layout/relations/joint-placement.js";
import { resolvedBends } from "../../dist/layout/sketch-bends.js";
import { bookMaps, sketchSource } from "../comparison/maps.mjs";

import {
  markdown,
  orders,
  certificateReport,
} from "./order-certificate-report.mjs";

const [destination] = process.argv.slice(2);
assert.ok(
  destination,
  "Pass an output directory; recorded evidence is never overwritten by default",
);
const summaries = [];
for (const [engineName, engine] of [
  ["elk", elkEngine],
  ["dagre", dagreEngine],
]) {
  mkdirSync(`${destination}/${engineName}`, { recursive: true });
  for (const widthEm of [undefined, 39]) {
    const width = widthEm ?? "natural";
    const catalogue = readFileSync(
      `docs/evidence/sketches/automaton/${engineName}-${width}.md`,
      "utf8",
    );
    const rows = [];
    for (const { id, manual } of bookMaps()) {
      const source = sketchSource(manual);
      const existing = await resolveExistingAtWidth(source, engine, measurer, {
        widthEm,
      });
      assert.ok(existing.sketch);
      const { problem, original } = existing.sketch;
      const records = [];
      const placement = jointSketchPlacement(
        problem,
        original,
        (relation, cycle) => {
          // restoreConflicts independently checks the positive cycle before this callback.
          assert.ok(cycle.includes(relation.id));
          records.push({ relation, cycle });
        },
      );
      assert.ok(placement, `${engineName}/${width}/${id}: placement refused`);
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
      const before = orders(
        source,
        Object.fromEntries(
          Object.entries(existing.resolved.nodes).map(([key, node]) => [
            key,
            node.box,
          ]),
        ),
      );
      const after = orders(source, placement.nodes);
      const counts = (pairs) =>
        Object.fromEntries(
          Object.entries(pairs).map(([key, set]) => [key, set.size]),
        );
      const initial = counts(before),
        joint = counts(after);
      for (const key of ["withinRank", "rank"]) {
        assert.equal(initial[key], choice.existing[key]);
        if (choice.reason !== "proposal-rejected")
          assert.equal(joint[key], choice.joint[key]);
      }
      const droppedOrders = new Set(
        records
          .filter(({ relation }) => !relation.id.startsWith("sketch.rank."))
          .map(({ relation }) => relation.id),
      );
      const orderLoss =
        joint.withinRank < initial.withinRank || joint.rank < initial.rank;
      const terminal =
        choice.reason === "proposal-rejected"
          ? "safety crossing"
          : choice.reason === "regression"
            ? orderLoss
              ? "order regression"
              : "crossing regression"
            : choice.variant === "joint"
              ? "joint selected"
              : choice.reason === "bend-limit"
                ? "bend limit"
                : "no improvement";
      const catalogueRow = catalogue
        .split("\n")
        .find((line) => new RegExp(`^\\| ${id}\\s+\\|`).test(line));
      assert.ok(
        catalogueRow?.includes(
          terminal === "safety crossing" ? "crossing rejection" : terminal,
        ),
        `${engineName}/${width}/${id}: catalogue changed`,
      );
      const verdict =
        choice.reason === "proposal-rejected"
          ? "not expressible"
          : Boolean(droppedOrders.size) === orderLoss
            ? "agrees"
            : "disagrees";
      const lost = Object.values(before).flatMap((set, i) =>
        [...set].filter((pair) => !Object.values(after)[i].has(pair)),
      );
      const uncovered = lost.filter((pair) => !droppedOrders.has(pair));
      const detail = `${engineName}/${id}-${width}.md`;
      await certificateReport(`${destination}/${detail}`, {
        engineName,
        id,
        width,
        terminal,
        verdict,
        initial,
        joint,
        droppedOrders,
        lost,
        uncovered,
        records,
      });
      rows.push({
        id,
        terminal,
        verdict,
        dropped: droppedOrders.size,
        orderLoss,
        uncovered: uncovered.length,
        initial,
        joint,
        detail,
      });
    }
    await markdown(`${destination}/${engineName}-${width}.md`, [
      `# Order mapping: ${engineName}, ${width}`,
      "",
      "Candidate rule: predict net order regression when at least one order relation was dropped. Safety-rejected cases never reach this guard; their latent counts are shown but their transition mapping is not expressible by an order certificate.",
      "",
      "| Map and certificates | Terminal | Dropped orders | Within-rank matches | Rank matches | Mapping |",
      "| --- | --- | ---: | --- | --- | --- |",
      ...rows.map(
        (r) =>
          `| [${r.id}](${r.detail}) | ${r.terminal} | ${r.dropped} | ${r.initial.withinRank} → ${r.joint.withinRank} | ${r.initial.rank} → ${r.joint.rank} | ${r.verdict} |`,
      ),
    ]);
    summaries.push({
      engine: engineName,
      width,
      rows: rows.length,
      agrees: rows.filter((r) => r.verdict === "agrees").length,
      disagrees: rows.filter((r) => r.verdict === "disagrees").length,
      notExpressible: rows.filter((r) => r.verdict === "not expressible")
        .length,
      terminalOrderRegressions: rows.filter(
        (r) => r.terminal === "order regression",
      ).length,
      orderRegressionsWithDrops: rows.filter(
        (r) => r.terminal === "order regression" && r.dropped,
      ).length,
      latentOrderLosses: rows.filter((r) => r.orderLoss).length,
      lostPairsWithoutDirectDrop: rows.reduce((sum, r) => sum + r.uncovered, 0),
    });
  }
}
writeFileSync(
  `${destination}/summary.json`,
  await format(JSON.stringify(summaries), { parser: "json" }),
);
console.log(JSON.stringify(summaries, null, 2));
