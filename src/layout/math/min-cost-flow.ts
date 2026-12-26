import type { ReducedObjective } from "./reduce-objective.js";

interface Arc {
  from: number;
  to: number;
  cost: number;
  edge: number;
  direction: 1 | -1;
}

function residualArcs(reduced: ReducedObjective): [Arc, Arc][] {
  return reduced.graph.edges.map((edge, i) => [
    { from: edge.from, to: edge.to, cost: -edge.weight, edge: i, direction: 1 },
    { from: edge.to, to: edge.from, cost: edge.weight, edge: i, direction: -1 },
  ]);
}

// Reuse records but keep the exact forward/reverse order of each pivot.
function residual(pairs: [Arc, Arc][], flow: number[], arcs: Arc[]) {
  let at = 0;
  for (let i = 0; i < pairs.length; i++) {
    arcs[at++] = pairs[i][0];
    if (flow[i] > 0) arcs[at++] = pairs[i][1];
  }
  arcs.length = at;
  return arcs;
}

function relax(arcs: Arc[], count: number) {
  const distance = Array<number>(count).fill(0);
  const predecessor = Array<Arc | undefined>(count);
  let changed = -1;
  for (let pass = 0; pass < count; pass++) {
    changed = -1;
    for (const arc of arcs) {
      const next = distance[arc.from] + arc.cost;
      if (next >= distance[arc.to]) continue;
      distance[arc.to] = next;
      predecessor[arc.to] = arc;
      changed = arc.to;
    }
    if (changed < 0) break;
  }
  return { distance, predecessor, changed };
}

function negativeCycle(
  predecessor: (Arc | undefined)[],
  changed: number,
): Arc[] {
  let vertex = changed;
  for (let i = 0; i < predecessor.length; i++)
    vertex = predecessor[vertex]!.from;
  const cycle: Arc[] = [];
  const start = vertex;
  do {
    const arc = predecessor[vertex]!;
    cycle.push(arc);
    vertex = arc.from;
  } while (vertex !== start);
  return cycle;
}

/** Integral cycle cancellation yields a dual flow and tight primal potentials. */
export function minimumCostFlow(reduced: ReducedObjective): {
  flow: number[];
  positions: number[];
} {
  const flow = [...reduced.costs];
  const count = reduced.graph.variables.length + 1;
  const pairs = residualArcs(reduced);
  const arcs: Arc[] = [];
  for (let pivot = 0; pivot < 10000; pivot++) {
    const result = relax(residual(pairs, flow, arcs), count);
    if (result.changed < 0) {
      const origin = result.distance[0];
      return {
        flow,
        positions: result.distance.map((value) => origin - value),
      };
    }
    const cycle = negativeCycle(result.predecessor, result.changed);
    const amount = Math.min(
      ...cycle
        .filter((arc) => arc.direction === -1)
        .map((arc) => flow[arc.edge]),
    );
    if (!Number.isSafeInteger(amount) || amount <= 0)
      throw new Error("Internal alignment error: unbounded objective");
    for (const arc of cycle) flow[arc.edge] += arc.direction * amount;
  }
  throw new Error("Internal alignment error: objective pivot limit");
}
