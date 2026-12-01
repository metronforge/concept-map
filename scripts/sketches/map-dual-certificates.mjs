import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { format } from "prettier";
import { fontTableMeasurer as measurer } from "../../dist/layout/measure.js";
import { elkEngine } from "../../dist/layout/elk.js";
import { dagreEngine } from "../../dist/layout/dagre.js";
import { resolveExistingAtWidth } from "../../dist/layout/layout.js";
import { selectSketch } from "../../dist/layout/select-sketch.js";
import { jointSketchPlacement } from "../../dist/layout/relations/joint-placement.js";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";
import { checkObjectiveCertificate } from "../../dist/layout/relations/check-objective.js";
import { objectiveCost } from "../../dist/layout/relations/objective.js";
import { resolvedBends } from "../../dist/layout/sketch-bends.js";
import { bookMaps, sketchSource } from "../comparison/maps.mjs";
import { markdown } from "./order-certificate-report.mjs";

const [destination] = process.argv.slice(2);
assert.ok(destination, "Pass an output directory; no recorded default");
const summaries = [];
for (const [engineName, engine] of [
  ["elk", elkEngine],
  ["dagre", dagreEngine],
]) {
  mkdirSync(`${destination}/${engineName}`, { recursive: true });
  for (const widthEm of [undefined, 39]) {
    const width = widthEm ?? "natural";
    const rows = [];
    for (const { id, manual } of bookMaps()) {
      const source = sketchSource(manual);
      const existing = await resolveExistingAtWidth(source, engine, measurer, {
        widthEm,
      });
      assert.ok(existing.sketch);
      const { problem, original } = existing.sketch;
      const p = jointSketchPlacement(problem, original);
      assert.ok(p, `${engineName}/${width}/${id}: no placement`);
      const graph = normalizeRelations(p.system);
      assert.ok(
        checkObjectiveCertificate(graph, p.terms, p.positions, p.certificate),
      );
      const primal = objectiveCost(p.terms, p.positions);
      const dual =
        graph.edges.reduce(
          (sum, edge, i) =>
            sum + BigInt(edge.weight) * BigInt(p.certificate.flows[i]),
          0n,
        ) +
        p.terms.reduce(
          (sum, term, i) =>
            sum + BigInt(term.offset) * BigInt(p.certificate.slopes[i]),
          0n,
        );
      assert.equal(primal, dual);
      // Evaluate the same objective at actual existing box coordinates. No
      // rounding or assertion that this drawing satisfies the joint system.
      const positions = [
        0,
        ...graph.variables.map((name, i) => {
          const box = existing.resolved.nodes[name.slice(2)]?.box;
          return box
            ? box[name.startsWith("x.") ? 0 : 1] * 64
            : p.positions[i + 1];
        }),
      ];
      for (const term of p.terms)
        for (const vertex of [term.from, term.to])
          assert.ok(
            vertex === 0 ||
              existing.resolved.nodes[graph.variables[vertex - 1].slice(2)],
            "objective must use only boxes and origin",
          );
      const baselineCost = p.terms.reduce(
        (sum, term) =>
          sum +
          term.weight *
            Math.abs(positions[term.from] - positions[term.to] + term.offset),
        0,
      );
      assert.ok(Number.isSafeInteger(Number(dual)));
      const predictedNoImprovement = Number(dual) >= baselineCost;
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
      // Anchor this replay to the previous complete, independently enumerated mapping.
      const prior = readFileSync(
        `docs/evidence/sketches/automaton/order-certificates/${engineName}/${id}-${width}.md`,
        "utf8",
      );
      const terminal = prior.match(/Terminal: (.+?)\. Mapping:/)?.[1];
      assert.ok(terminal);
      const expected =
        choice.reason === "proposal-rejected"
          ? "safety crossing"
          : choice.reason === "regression"
            ? choice.measures.some((key) =>
                ["rank", "withinRank"].includes(key),
              )
              ? "order regression"
              : "crossing regression"
            : choice.variant === "joint"
              ? "joint selected"
              : choice.reason === "bend-limit"
                ? "bend limit"
                : "no improvement";
      assert.equal(terminal, expected);
      const verdict =
        choice.reason === "proposal-rejected"
          ? "not expressible"
          : predictedNoImprovement === (choice.reason === "no-improvement")
            ? "agrees"
            : "disagrees";
      const detail = `${engineName}/${id}-${width}.json`;
      const row = {
        id,
        engine: engineName,
        width,
        terminal,
        verdict,
        certificateChecked: true,
        primal: primal.toString(),
        dual: dual.toString(),
        baselineCost,
        baselineOffGridCoordinates: positions.filter(
          (v) => !Number.isSafeInteger(v),
        ).length,
        baselineViolatedBounds: graph.edges.filter(
          (e) => positions[e.to] - positions[e.from] < e.weight,
        ).length,
        predictedNoImprovement,
        existing: choice.existing,
        joint: choice.reason === "proposal-rejected" ? null : choice.joint,
        proofStatus: "not expressible",
        reason:
          "The dual bounds absolute weighted L1 cost, not translated Euclidean distance, routed bends or guarded gains.",
      };
      writeFileSync(
        `${destination}/${detail}`,
        await format(JSON.stringify(row), { parser: "json" }),
      );
      rows.push({ ...row, detail });
    }
    await markdown(`${destination}/${engineName}-${width}.md`, [
      `# Dual mapping: ${engineName}, ${width}`,
      "",
      "Costs are weighted grid ticks. The numerical predicate is dual ≥ existing objective cost. Agreement with a terminal is empirical, not an acceptance certificate; proof status is not expressible for every row. Safety rejections precede comparison.",
      "",
      "| Map and report | Terminal | Dual | Existing cost | Predict no improvement | Predicate mapping |",
      "| --- | --- | ---: | ---: | --- | --- |",
      ...rows.map(
        (r) =>
          `| [${r.id}](${r.detail}) | ${r.terminal} | ${r.dual} | ${r.baselineCost} | ${r.predictedNoImprovement} | ${r.verdict} |`,
      ),
    ]);
    summaries.push({
      engine: engineName,
      width,
      rows: rows.length,
      certificatesChecked: rows.filter((r) => r.certificateChecked).length,
      agrees: rows.filter((r) => r.verdict === "agrees").length,
      disagrees: rows.filter((r) => r.verdict === "disagrees").length,
      notExpressible: rows.filter((r) => r.verdict === "not expressible")
        .length,
      predictsNoImprovement: rows.filter((r) => r.predictedNoImprovement)
        .length,
      terminalNoImprovement: rows.filter((r) => r.terminal === "no improvement")
        .length,
      proofNotExpressible: rows.filter(
        (r) => r.proofStatus === "not expressible",
      ).length,
    });
  }
}
writeFileSync(
  `${destination}/summary.json`,
  await format(JSON.stringify(summaries), { parser: "json" }),
);
console.log(JSON.stringify(summaries, null, 2));
