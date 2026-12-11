import { useBudget } from "../math/affine-account.js";
import type { Budget } from "../math/budget.js";
import type { LayoutResult } from "../types.js";
import type { ObjectiveCertificate } from "../math/check-objective.js";
import type { ArrowTerm } from "./objective.js";
import type { RelationGraph, RelationSystem } from "../math/types.js";

export interface SketchProgram {
  system: RelationSystem;
  graph: RelationGraph;
  terms: ArrowTerm[];
  axis?: 0 | 1;
  initial?: LayoutResult;
}

export type BindSketch = (program: SketchProgram) => SketchCheck;

export type SketchCheck = (
  boxes: LayoutResult["nodes"],
  certificate: ObjectiveCertificate,
) => boolean;
export function freezeProgram(budget: Budget, program: SketchProgram) {
  const { system, graph, terms } = program;
  const arrays = [
    system.variables,
    system.anchors,
    system.relations,
    graph.variables,
    graph.sizes,
    graph.edges,
    terms,
  ];
  useBudget(() =>
    budget.charge({
      work: arrays.reduce((total, items) => total + items.length, 0),
    }),
  );
  for (const edge of graph.edges) Object.freeze(edge.source);
  for (const array of arrays) {
    for (const item of array) Object.freeze(item);
    Object.freeze(array);
  }
  Object.freeze(system);
  Object.freeze(graph);
  Object.freeze(program);
  return true;
}
