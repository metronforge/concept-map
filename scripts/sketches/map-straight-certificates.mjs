import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { format } from "prettier";
import { fontTableMeasurer as measurer } from "../../dist/layout/measure.js";
import { elkEngine } from "../../dist/layout/elk.js";
import { dagreEngine } from "../../dist/layout/dagre.js";
import { resolveExistingAtWidth } from "../../dist/layout/layout.js";
import { problemGraph } from "../../dist/layout/build-problem.js";
import { jointSketchProblem } from "../../dist/layout/relations/joint-preferences.js";
import { solveRelations } from "../../dist/layout/relations/solve.js";
import { checkRelations } from "../../dist/layout/relations/check.js";
import { routeJointSketch } from "../../dist/layout/route/joint-route.js";
import { routeBounds } from "../../dist/layout/route/channel-layout.js";
import { bendCount, resolvedBends } from "../../dist/layout/sketch-bends.js";
import { bookMaps, sketchSource } from "../comparison/maps.mjs";
import { straightEqualities } from "./straight-certificate-relations.mjs";
import { markdown } from "./order-certificate-report.mjs";

const [destination] = process.argv.slice(2);
assert.ok(destination, "Pass an output directory; no recorded default");
const summaries = [];
const bends = (points) => bendCount({ edges: { edge: { points } } });

for (const [engineName, engine] of [
  ["elk", elkEngine],
  ["dagre", dagreEngine],
]) {
  mkdirSync(`${destination}/${engineName}`, { recursive: true });
  for (const widthEm of [undefined, 39]) {
    const width = widthEm ?? "natural",
      rows = [];
    for (const { id, manual } of bookMaps()) {
      const source = sketchSource(manual);
      const existing = await resolveExistingAtWidth(source, engine, measurer, {
        widthEm,
      });
      assert.ok(existing.sketch);
      const { problem, original } = existing.sketch;
      const graph = problemGraph(problem);
      const base = jointSketchProblem(problem, original);
      assert.ok(base);
      const { relations, unsupported } = straightEqualities(
        graph,
        original,
        existing.resolved,
      );
      const system = { ...base, relations: [...base.relations, ...relations] };
      const solution = solveRelations(system);
      assert.ok(checkRelations(system, solution));
      const contradictory = solution.status === "contradictory";
      let routed = null;
      if (!contradictory) {
        const positions = new Map(
          solution.placements.map((p) => [p.variable, p.position]),
        );
        const nodes = Object.fromEntries(
          Object.entries(original.nodes).map(([key, box]) => [
            key,
            [
              positions.get(`x.${key}`),
              positions.get(`y.${key}`),
              box[2],
              box[3],
            ],
          ]),
        );
        const result = routeJointSketch(
          graph,
          original,
          nodes,
          routeBounds(nodes),
          problem.constraints,
        );
        if (result)
          routed = {
            bends: bendCount(result),
            preservedStraight: relations.filter(
              (r) => !bends(result.edges[r.id.slice(9)].points),
            ).length,
            bentArrows: relations
              .filter((r) => bends(result.edges[r.id.slice(9)].points))
              .map((r) => r.id.slice(9)),
          };
      }
      const prior = JSON.parse(
        readFileSync(
          `docs/evidence/sketches/automaton/dual-certificates/${engineName}/${id}-${width}.json`,
          "utf8",
        ),
      );
      assert.equal(resolvedBends(existing.resolved), prior.existing.bends);
      const ceilingReached =
        widthEm === undefined &&
        ["joint selected", "bend limit"].includes(prior.terminal);
      const verdict =
        !ceilingReached || (unsupported.length && !contradictory)
          ? "not expressible"
          : contradictory === (prior.terminal === "bend limit")
            ? "agrees"
            : "disagrees";
      const cycleSources = contradictory
        ? solution.cycle.map((s) => ({
            ...s,
            constraint:
              s.kind === "anchor"
                ? system.anchors.find((a) => a.id === s.id)
                : system.relations.find((r) => r.id === s.id),
          }))
        : null;
      const row = {
        id,
        engine: engineName,
        width,
        terminal: prior.terminal,
        verdict,
        equalities: relations,
        unsupported,
        certificateChecked: true,
        status: solution.status,
        cycle: contradictory
          ? { sum: solution.sum, sources: cycleSources }
          : null,
        // Feasible coordinates are reproducible from solveRelations and checked above.
        existingBends: resolvedBends(existing.resolved),
        routed,
        proofStatus: "not expressible",
        reason:
          "Fixed-port alignment does not fix router sides, slots, obstacles or the total bend budget. Infeasibility concerns this chosen arrow set only; preferred pins remain objective terms.",
      };
      const detail = `${engineName}/${id}-${width}.json`;
      const output = await format(JSON.stringify(row), { parser: "json" });
      assert.ok(output.split("\n").length <= 500, detail);
      writeFileSync(`${destination}/${detail}`, output);
      rows.push({ ...row, detail });
    }
    await markdown(`${destination}/${engineName}-${width}.md`, [
      `# Straight-arrow mapping: ${engineName}, ${width}`,
      "",
      "Predict a bend-limit rejection from infeasibility of fixed engine-port equalities for the existing drawing's straight arrows. Only natural cases reaching the ceiling are compared. Other cases and feasible subsets with off-grid offsets are not expressible. An inconsistent subset already proves the full set impossible. Numerical agreement is not a bend-budget certificate.",
      "",
      "| Map and report | Terminal | Equalities | Unsupported | System | Routed bends / existing | Straight arrows bent after routing | Mapping |",
      "| --- | --- | ---: | ---: | --- | --- | ---: | --- |",
      ...rows.map(
        (r) =>
          `| [${r.id}](${r.detail}) | ${r.terminal} | ${r.equalities.length} | ${r.unsupported.length} | ${r.status} | ${r.routed?.bends ?? "—"} / ${r.existingBends} | ${r.routed?.bentArrows.length ?? "—"} | ${r.verdict} |`,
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
      contradictory: rows.filter((r) => r.status === "contradictory").length,
      withUnsupported: rows.filter((r) => r.unsupported.length).length,
      feasibleRouted: rows.filter((r) => r.routed).length,
      feasibleWithStraightArrowBent: rows.filter(
        (r) => r.routed?.bentArrows.length,
      ).length,
      feasibleOverBudget: rows.filter(
        (r) => r.routed && r.routed.bends > r.existingBends,
      ).length,
      proofNotExpressible: rows.length,
    });
  }
}
writeFileSync(
  `${destination}/summary.json`,
  await format(JSON.stringify(summaries), { parser: "json" }),
);
console.log(JSON.stringify(summaries, null, 2));
