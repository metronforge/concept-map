import { checkObjectiveCertificate } from "../math/check-objective.js";
import type { ObjectiveCertificate } from "../math/check-objective.js";
import {
  reduceJointSketch,
  restoreJointCoordinates,
} from "../math/joint-reduction.js";
import type { ReducedJointSketch } from "../math/joint-reduction.js";
import { normalizeRelations } from "../math/normalize.js";
import type { ArrowTerm } from "./objective.js";
import { optimiseArrows } from "./optimise.js";
import type { RelationGraph, RelationSystem } from "../math/types.js";

function substituteTerms(terms: ArrowTerm[], reduced: ReducedJointSketch) {
  return terms.map((term) => {
    const offset =
      term.offset + reduced.offsets[term.from] - reduced.offsets[term.to];
    if (!Number.isSafeInteger(offset))
      throw new RangeError("Reduced objective offset exceeds exact ticks");
    return {
      ...term,
      from: reduced.vertices[term.from],
      to: reduced.vertices[term.to],
      offset,
    };
  });
}

/** Restore surviving bound flows in original edge order. */
function originalFlows(
  graph: RelationGraph,
  reduced: ReducedJointSketch,
  flows: number[],
) {
  let next = 0;
  return graph.edges.map((edge) =>
    reduced.vertices[edge.from] === reduced.vertices[edge.to]
      ? 0
      : flows[next++],
  );
}

function balances(
  graph: RelationGraph,
  terms: ArrowTerm[],
  certificate: ObjectiveCertificate,
) {
  const balance = Array<bigint>(graph.variables.length + 1).fill(0n);
  for (const [i, edge] of graph.edges.entries()) {
    balance[edge.from] += BigInt(certificate.flows[i]);
    balance[edge.to] -= BigInt(certificate.flows[i]);
  }
  for (const [i, term] of terms.entries()) {
    balance[term.from] += BigInt(certificate.slopes[i]);
    balance[term.to] -= BigInt(certificate.slopes[i]);
  }
  return balance;
}

/** Fixed vertices can carry residual slope. Route it to the origin on their
 * checked tight lower/upper paths, preserving nonnegative flows and dual cost.
 */
function liftCertificate(
  graph: RelationGraph,
  terms: ArrowTerm[],
  reduced: ReducedJointSketch,
  certificate: ObjectiveCertificate,
): ObjectiveCertificate {
  const lifted = {
    slopes: certificate.slopes,
    flows: originalFlows(graph, reduced, certificate.flows),
  };
  const balance = balances(graph, terms, lifted);
  for (const [i, bound] of reduced.bounds.entries()) {
    if (!bound.determined || balance[i + 1] === 0n) continue;
    const amount = balance[i + 1];
    const path = amount > 0n ? bound.lowerPath! : bound.upperPath!;
    for (const source of path) {
      const index = graph.edges.findIndex(
        (edge) =>
          edge.source.kind === source.kind &&
          edge.source.id === source.id &&
          edge.source.reverse === source.reverse,
      );
      lifted.flows[index] = Number(
        BigInt(lifted.flows[index]) + (amount < 0n ? -amount : amount),
      );
    }
  }
  return lifted;
}

/** Optimise once after fixed-coordinate substitution. Only the restored full
 * placement and its full certificate decide acceptance. No layout caller yet.
 */
export function optimiseJointSketch(
  system: RelationSystem,
  terms: ArrowTerm[],
  boxes: string[],
) {
  const reduced = reduceJointSketch(system, boxes);
  if (!reduced) return null;
  const graph = normalizeRelations(system);
  const optimum = optimiseArrows(
    reduced.graph,
    substituteTerms(terms, reduced),
    Array(reduced.graph.variables.length + 1).fill(0),
  );
  if (!optimum) return null;
  const positions = restoreJointCoordinates(reduced, optimum.positions);
  const certificate = liftCertificate(
    graph,
    terms,
    reduced,
    optimum.certificate,
  );
  return checkObjectiveCertificate(graph, terms, positions, certificate)
    ? { positions, certificate, counts: reduced.counts }
    : null;
}
