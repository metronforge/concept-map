import { routeDrawing } from "../fixtures/route-sketches.js";
import { expect, it } from "vitest";
import { sketchSource } from "../../../scripts/comparison/maps.mjs";
import {
  buildProblem,
  problemGraph,
} from "../../../src/layout/build-problem.js";
import { elkEngine } from "../../../src/layout/elk.js";
import { dagreEngine } from "../../../src/layout/dagre.js";
import { fontTableMeasurer as measure } from "../../../src/layout/measure.js";
import { proposeJointSketch } from "../../../src/layout/propose-joint-sketch.js";
import { resolveJointSketch } from "../../../src/layout/resolve-joint-sketch.js";
import { normalizeRelations } from "../../../src/layout/math/normalize.js";
import { checkObjectiveCertificate } from "../../../src/layout/math/check-objective.js";
import { check } from "../../../src/layout/stages/report.js";
import { refine } from "../../../src/layout/stages/refine.js";
import { atWidth } from "../../../src/layout/width.js";
import { newRoutingDefects } from "../../../src/layout/routing-defects.js";

async function fixture(id: string, engine = elkEngine) {
  const source = sketchSource(routeDrawing(id));
  const problem = buildProblem(source, measure.measure);
  const original = await engine.place!(problem);
  return { source, problem, original };
}

it.each([
  ["1-1", elkEngine, undefined],
  ["1-1", elkEngine, 39],
  ["2-2", dagreEngine, 39],
  ["2-4", dagreEngine, undefined],
  ["2-4", dagreEngine, 39],
  ["offset", elkEngine, undefined],
  ["offset", elkEngine, 39],
  ["2-4", elkEngine, undefined],
  ["2-4", elkEngine, 39],
  ["fork", elkEngine, 39],
  ["6-1", elkEngine, undefined],
  ["6-1", elkEngine, 39],
] as const)(
  "returns a checked single optimum for %s with %s at %s em",
  async (id, engine, width) => {
    const { source, problem, original } = await fixture(id, engine);
    const saved = structuredClone({ source, problem, original });
    const proposal = proposeJointSketch(
      source,
      problem,
      original,
      measure,
      width,
    );
    expect(proposal.placement).not.toBeNull();
    expect(proposal.result).not.toBe(original);
    const placement = proposal.placement!;
    expect(placement.counts.fixedBoxes + placement.counts.freeBoxes).toBe(
      Object.keys(original.nodes).length,
    );
    const graph = normalizeRelations(placement.system);
    const positions = [
      0,
      ...graph.variables.map((name, i) => {
        const box = proposal.result.nodes[name.slice(2)];
        return box
          ? box[name.startsWith("x.") ? 0 : 1] * 64
          : placement.positions[i + 1];
      }),
    ];
    expect(
      checkObjectiveCertificate(
        graph,
        placement.terms,
        positions,
        placement.certificate,
      ),
    ).toBe(true);
    // Resolution may translate the drawing, but must never move a certified box
    // relative to another one, or discard the reserved label measurements.
    const ids = Object.keys(original.nodes);
    const first = ids[0];
    for (const id of ids)
      for (const axis of [0, 1]) {
        expect(
          proposal.resolved.nodes[id].box[axis] -
            proposal.resolved.nodes[first].box[axis],
        ).toBeCloseTo(
          proposal.result.nodes[id][axis] - proposal.result.nodes[first][axis],
          10,
        );
      }
    const baseline = resolveJointSketch(
      source,
      problemGraph(problem),
      original,
      measure,
      width,
    );
    for (const transform of [false, true]) {
      const draw = (map: typeof baseline) =>
        transform && width ? refine(map, atWidth(measure, map, width)) : map;
      const before = draw(baseline),
        after = draw(proposal.resolved);
      const beforeOptions = { measureLabel: atWidth(measure, baseline, width) };
      const afterOptions = {
        measureLabel: atWidth(measure, proposal.resolved, width),
      };
      expect(
        newRoutingDefects(source, before, after, beforeOptions, afterOptions),
      ).toEqual([]);
      const report = check(source, after, afterOptions);
      expect(report.crossings.count).toBeLessThanOrEqual(
        check(source, before, beforeOptions).crossings.count,
      );
      expect(
        report.constraints.filter((c) => c.strength === "required" && !c.holds),
      ).toEqual([]);
    }
    expect({ source, problem, original }).toEqual(saved);
  },
);

it("keeps the engine fallback and dropped-pair reports when the optimum adds crossings", async () => {
  const { source, problem, original } = await fixture("0-1");
  const dropped: string[] = [];
  const proposal = proposeJointSketch(
    source,
    problem,
    original,
    measure,
    39,
    (relation) => dropped.push(relation.id),
  );
  expect(proposal.placement).toBeNull();
  expect(proposal.result).toBe(original);
  expect(proposal.resolved).toEqual(
    resolveJointSketch(source, problemGraph(problem), original, measure, 39),
  );
  expect(dropped).toContain("sketch.test:client");
});

it("keeps the engine fallback when required relations contradict", async () => {
  const { source, original } = await fixture("1-1");
  const node = Object.keys(source.nodes)[0];
  source.layout!.hints.push(
    { kind: "pin", node, strength: "required", at: [10, 10] },
    { kind: "pin", node, strength: "required", at: [50, 50] },
  );
  const problem = buildProblem(source, measure.measure);
  const proposal = proposeJointSketch(source, problem, original, measure);
  expect(proposal.placement).toBeNull();
  expect(proposal.result).toBe(original);
  expect(proposal.resolved).toEqual(
    resolveJointSketch(source, problemGraph(problem), original, measure),
  );
});

it("keeps the engine drawing when its interior terminal cannot be routed", async () => {
  const { source, problem, original } = await fixture("1-1");
  const edge = problem.edges[0];
  const box = original.nodes[edge.from];
  original.edges[edge.id].points[0] = [
    box[0] + box[2] / 2,
    box[1] + box[3] / 2,
  ];
  const saved = structuredClone({ source, problem, original });
  const proposal = proposeJointSketch(source, problem, original, measure, 39);
  expect(proposal.placement).toBeNull();
  expect(proposal.result).toBe(original);
  expect(proposal.resolved).toEqual(
    resolveJointSketch(source, problemGraph(problem), original, measure, 39),
  );
  expect({ source, problem, original }).toEqual(saved);
});
