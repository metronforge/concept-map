import type { Rational } from "./rational.js";
import type { RelationGraph, RelationEdge } from "./types.js";

export interface MixedGraph {
  variables: RelationGraph["variables"];
  edges: Pick<RelationEdge, "from" | "to" | "weight">[];
}

/** Weights refer to original bounds (nonnegative) and equalities (signed). */
export interface MixedFarkasWitness {
  bounds: Rational[];
  equalities: Rational[];
}
