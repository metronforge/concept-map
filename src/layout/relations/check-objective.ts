import type { ArrowTerm } from "./objective.js";
import type { RelationGraph } from "./types.js";

/** A flow on each bound and a signed slope for each absolute-value term. */
export interface ObjectiveCertificate {
  slopes: number[];
  flows: number[];
}

function validShape(
  graph: RelationGraph,
  terms: ArrowTerm[],
  positions: number[],
  certificate: ObjectiveCertificate,
): boolean {
  return (
    positions.length === graph.variables.length + 1 &&
    certificate.slopes.length === terms.length &&
    certificate.flows.length === graph.edges.length &&
    positions[0] === 0 &&
    positions.every(Number.isSafeInteger)
  );
}

/** Check feasibility and equal primal/dual values without running an optimiser. */
export function checkObjectiveCertificate(
  graph: RelationGraph,
  terms: ArrowTerm[],
  positions: number[],
  certificate: ObjectiveCertificate,
): boolean {
  const count = graph.variables.length + 1;
  if (!validShape(graph, terms, positions, certificate)) return false;
  const values = positions.map(BigInt);
  const balance = Array<bigint>(count).fill(0n);
  let primal = 0n;
  let dual = 0n;
  for (const [i, edge] of graph.edges.entries()) {
    const flow = certificate.flows[i];
    if (!Number.isSafeInteger(flow) || flow < 0) return false;
    if (values[edge.to] - values[edge.from] < BigInt(edge.weight)) return false;
    const amount = BigInt(flow);
    balance[edge.from] += amount;
    balance[edge.to] -= amount;
    dual += amount * BigInt(edge.weight);
  }
  for (const [i, term] of terms.entries()) {
    const slope = certificate.slopes[i];
    if (!Number.isSafeInteger(slope) || Math.abs(slope) > term.weight)
      return false;
    const difference =
      2n * (values[term.from] - values[term.to]) + BigInt(term.offset);
    primal +=
      BigInt(term.weight) * (difference < 0n ? -difference : difference);
    dual += BigInt(slope) * BigInt(term.offset);
    balance[term.from] += 2n * BigInt(slope);
    balance[term.to] -= 2n * BigInt(slope);
  }
  return balance.slice(1).every((value) => value === 0n) && primal === dual;
}
