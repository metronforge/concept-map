import type { ArrowTerm } from "./arrow-terms.js";
import type { RelationEdge, RelationGraph } from "./types.js";

export interface ReducedObjective {
  graph: RelationGraph;
  costs: number[];
  constant: bigint;
}

/** Each arrow gets a node above both endpoints, making L1 cost linear. */
export function reduceArrowObjective(
  graph: RelationGraph,
  terms: ArrowTerm[],
): ReducedObjective {
  const variables = [...graph.variables];
  const edges = [...graph.edges];
  const costs = graph.edges.map(() => 0);
  let constant = 0n;
  for (const [i, term] of terms.entries()) {
    let id = `#arrow:${i}`;
    while (variables.includes(id)) id = `#${id}`;
    variables.push(id);
    const auxiliary = variables.length;
    const source: RelationEdge["source"] = {
      kind: "relation",
      id,
      reverse: false,
    };
    edges.push(
      { from: term.from, to: auxiliary, weight: 0, source },
      { from: term.to, to: auxiliary, weight: -term.offset, source },
    );
    costs.push(term.weight, term.weight);
    constant += BigInt(term.weight) * BigInt(term.offset);
  }
  return {
    graph: { variables, sizes: [...graph.sizes, ...terms.map(() => 0)], edges },
    costs,
    constant,
  };
}

/** Evaluate the linear objective in exact grid-tick integers. */
export function reducedCost(
  reduced: ReducedObjective,
  positions: number[],
): bigint {
  if (
    positions.length !== reduced.graph.variables.length + 1 ||
    !positions.every(Number.isSafeInteger)
  )
    throw new RangeError("Reduced positions must be exact grid ticks");
  return reduced.graph.edges.reduce(
    (sum, edge, i) =>
      sum +
      BigInt(reduced.costs[i]) *
        (BigInt(positions[edge.to]) - BigInt(positions[edge.from])),
    reduced.constant,
  );
}
