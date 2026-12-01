import assert from "node:assert/strict";
import { fontTableMeasurer as measurer } from "../../dist/layout/measure.js";
import { problemGraph } from "../../dist/layout/build-problem.js";
import { jointSketchProblem } from "../../dist/layout/relations/joint-preferences.js";
import { jointSketchPlacement } from "../../dist/layout/relations/joint-placement.js";
import { normalizeRelations } from "../../dist/layout/relations/normalize.js";
import { longestPaths } from "../../dist/layout/relations/paths.js";
import { checkObjectiveCertificate } from "../../dist/layout/relations/check-objective.js";
import { routeJointSketch } from "../../dist/layout/route/joint-route.js";
import { routeBounds } from "../../dist/layout/route/channel-layout.js";
import { resolveJointSketch } from "../../dist/layout/resolve-joint-sketch.js";
import { proposeJointSketch } from "../../dist/layout/propose-joint-sketch.js";
import { safeJointSketch } from "../../dist/layout/joint-safety.js";
import { check } from "../../dist/layout/stages/report.js";
import { newRoutingDefects } from "../../dist/layout/routing-defects.js";
import { refine } from "../../dist/layout/stages/refine.js";
import { atWidth } from "../../dist/layout/width.js";

// Replay proposal stages; assert against the production proposal so a
// changed stage cannot silently leave this diagnostic explanation out of date.
export function traceProposal(source, problem, original, widthEm) {
  const graph = problemGraph(problem);
  const draw = (result, width) =>
    resolveJointSketch(source, graph, result, measurer, width);
  const fallback = draw(original, widthEm);
  const proposal = proposeJointSketch(
    source,
    problem,
    original,
    measurer,
    widthEm,
  );
  const reject = (reason, detail) => {
    assert.equal(proposal.placement, null);
    assert.deepEqual(proposal.result, original);
    assert.deepEqual(proposal.resolved, fallback);
    return { reason, detail };
  };
  const placement = jointSketchPlacement(problem, original);
  if (!placement) {
    const system = jointSketchProblem(problem, original);
    if (!system)
      return reject("contradiction", "required relations remain contradictory");
    const relations = normalizeRelations(system);
    const paths = longestPaths(
      relations,
      Array(relations.variables.length + 1).fill(0),
    );
    return reject(
      paths.changed === undefined ? "certificate" : "infeasible",
      "joint placement refused",
    );
  }
  const result = routeJointSketch(
    graph,
    original,
    placement.nodes,
    routeBounds(placement.nodes),
    problem.constraints,
  );
  if (!result)
    return reject("route rejected", "router returned no complete route");
  const relations = normalizeRelations(placement.system);
  const positions = [
    0,
    ...relations.variables.map((name, i) => {
      const box = result.nodes[name.slice(2)];
      return box
        ? box[name.startsWith("x.") ? 0 : 1] * 64
        : placement.positions[i + 1];
    }),
  ];
  if (
    !checkObjectiveCertificate(
      relations,
      placement.terms,
      positions,
      placement.certificate,
    )
  )
    return reject("certificate", "routed boxes fail the objective certificate");
  const resolved = draw(result, widthEm);
  const failures = safetyFailures(source, fallback, resolved, widthEm);
  assert.equal(
    failures.length === 0,
    safeJointSketch(
      source,
      fallback,
      resolved,
      measurer,
      widthEm === undefined ? undefined : { measurer, widthEm },
    ),
  );
  if (failures.length) {
    // A reservation-specific failure must disappear with the same nodes and
    // routes at natural text sizes. Other safety losses are route rejections.
    const naturalSafe =
      widthEm !== undefined &&
      safeJointSketch(
        source,
        draw(original, undefined),
        draw(result, undefined),
        measurer,
      );
    return reject(
      naturalSafe ? "label reservation" : "route rejected",
      failures.join("; "),
    );
  }
  assert.deepEqual(proposal.result, result);
  assert.deepEqual(proposal.resolved, resolved);
  assert.deepEqual(proposal.placement, placement);
  return null;
}

/** Mirror the two safety views, listing independent failures instead of
 * short-circuiting on the first false condition. Never changes check bands. */
function safetyFailures(source, before, after, widthEm) {
  const beforeMeasure =
    widthEm === undefined ? measurer : atWidth(measurer, before, widthEm);
  const afterMeasure =
    widthEm === undefined ? measurer : atWidth(measurer, after, widthEm);
  const options = { measureLabel: beforeMeasure };
  const afterOptions = { measureLabel: afterMeasure };
  const failures = [];
  for (const pass of widthEm === undefined ? ["raw"] : ["raw", "refined"]) {
    const base = pass === "raw" ? before : refine(before, beforeMeasure);
    const candidate = pass === "raw" ? after : refine(after, afterMeasure);
    const initial = check(source, base, options);
    const report = check(source, candidate, afterOptions);
    for (const constraint of report.constraints.filter(
      (c) => c.strength === "required" && !c.holds,
    ))
      failures.push(`${pass} required: ${constraint.message}`);
    if (report.crossings.count > initial.crossings.count)
      failures.push(
        `${pass} crossings: ${initial.crossings.count} → ${report.crossings.count}`,
      );
    for (const { a, b } of newRoutingDefects(
      source,
      base,
      candidate,
      options,
      afterOptions,
    ))
      failures.push(`${pass} new contact: ${a} / ${b}`);
  }
  return failures;
}
