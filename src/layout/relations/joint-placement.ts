import type { BindSketch } from "./sketch-program.js";
import type { LayoutProblem } from "../problem.js";
import type { LayoutResult } from "../types.js";
import { jointSketchProblem } from "./joint-preferences.js";
import { jointSketchObjective } from "./joint-objective.js";
import { optimiseJointSketch } from "./joint-optimise.js";
import { normalizeRelations } from "../math/normalize.js";
import { units } from "../math/space.js";
import type { RecordSketchConflict } from "./sketch-order.js";

/** One certified placement of both box coordinates, before routing. */
export function jointSketchPlacement(
  problem: LayoutProblem,
  original: LayoutResult,
  record?: RecordSketchConflict,
  bind?: BindSketch,
) {
  const system = jointSketchProblem(problem, original, record);
  if (!system) return null;
  const graph = normalizeRelations(system);
  const terms = jointSketchObjective(problem, graph, { pin: 1, arrow: 1 });
  const verifyObjective = bind?.({ system, graph, terms, initial: original });
  const optimum = optimiseJointSketch(
    system,
    terms,
    Object.keys(original.nodes),
  );
  if (!optimum) return null;
  const vertices = new Map(graph.variables.map((id, i) => [id, i + 1]));
  const nodes = Object.fromEntries(
    Object.entries(original.nodes).map(([id, box]) => [
      id,
      [
        units(optimum.positions[vertices.get(`x.${id}`)!]),
        units(optimum.positions[vertices.get(`y.${id}`)!]),
        box[2],
        box[3],
      ] as LayoutResult["nodes"][string],
    ]),
  );
  return { ...optimum, nodes, system, terms, verifyObjective };
}
