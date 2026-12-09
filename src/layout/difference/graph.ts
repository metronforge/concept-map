import type { Budget } from "../math/budget.js";
import type { Occurrence } from "../math/formula.js";
import { requireScope, type Scope } from "../math/scope.js";
import { longestPaths, positiveCycle } from "../relations/paths.js";
import type { RelationEdge, RelationGraph } from "../relations/types.js";
import { admit, type ShadowStorage } from "../shadow/work.js";

const q = (numerator: bigint, denominator = 1n) => ({ numerator, denominator });

interface Difference {
  readonly from: number;
  readonly to: number;
  readonly amount: bigint;
  readonly scale: bigint;
}

function difference(occurrence: Occurrence): Difference | undefined {
  const { coefficients, bound } = occurrence.row;
  let from = 0,
    to = 0,
    magnitude = 0n;
  for (const [i, cell] of coefficients.entries()) {
    if (cell.denominator !== 1n) return undefined;
    const value = cell.numerator;
    if (value === 0n) continue;
    const abs = value < 0n ? -value : value;
    if (magnitude !== 0n && magnitude !== abs) return undefined;
    magnitude = abs;
    if (value > 0n) {
      if (from) return undefined;
      from = i + 1;
    } else {
      if (to) return undefined;
      to = i + 1;
    }
  }
  if (
    !magnitude ||
    bound.denominator !== 1n ||
    bound.numerator % magnitude !== 0n
  )
    return undefined;
  const amount = -bound.numerator / magnitude;
  if (!Number.isSafeInteger(Number(amount))) return undefined;
  return { from, to, amount, scale: magnitude };
}

interface EdgeProof {
  readonly occurrence: Occurrence;
  readonly weight: ReturnType<typeof q>;
}

function edge(
  from: number,
  to: number,
  weight: bigint,
  occurrence: Occurrence,
  reverse: boolean,
): RelationEdge {
  return {
    from,
    to,
    weight: Number(weight),
    source: { kind: "relation", id: occurrence.id, reverse },
  };
}

function applicableConjunction(scope: Scope) {
  return (
    scope.branch.kind === "true" &&
    scope.selection.kind === "true" &&
    scope.domain.kind === "grid" &&
    scope.domain.step.numerator === 1n &&
    scope.domain.step.denominator === 1n &&
    scope.model.ledger.groups.every(
      ({ formula }) =>
        formula.kind === "and" &&
        formula.children.every((child) => child.kind === "atom"),
    )
  );
}

function derive(scope: Scope, owner: ShadowStorage) {
  const { ledger, space } = scope.model;
  owner.reserve(
    3 * space.coordinates.length + 10 * ledger.occurrences.length + 1,
  );
  const variables = space.coordinates.map(({ id }) => id);
  const edges: RelationEdge[] = [];
  const proofs = new Map<RelationEdge, EdgeProof>();
  let max = 0n;
  for (const occurrence of ledger.occurrences) {
    const row = difference(occurrence);
    if (!row) return undefined;
    const { from, to, amount, scale } = row;
    max = [max, amount, -amount].reduce((left, right) =>
      left > right ? left : right,
    );
    const forward = edge(from, to, amount, occurrence, false);
    edges.push(forward);
    proofs.set(forward, { occurrence, weight: q(1n, scale) });
    if (occurrence.row.relation === "eq") {
      const reverse = edge(to, from, -amount, occurrence, true);
      edges.push(reverse);
      proofs.set(reverse, { occurrence, weight: q(-1n, scale) });
    }
  }
  return {
    graph: { variables, edges, sizes: [] } satisfies RelationGraph,
    proofs,
    max,
  };
}

function boundedPaths(graph: RelationGraph, max: bigint, budget: Budget) {
  const vertices = graph.variables.length + 1;
  const visits = vertices * graph.edges.length;
  // Bound every relaxation and the subsequent origin subtraction exactly.
  if (2n * BigInt(visits) * max > BigInt(Number.MAX_SAFE_INTEGER))
    return undefined;
  admit(() => budget.charge({ work: visits + 3 * vertices }));
  admit(() => budget.arithmetic(53, 53n, visits + 2 * vertices));
  return longestPaths(graph, Array<number>(vertices).fill(0));
}
/** Only applicable original occurrences from an already corresponding scope
 * enter this projection. Vertex zero is the exact origin. */
export function proposeDifference(
  scope: Scope,
  budget: Budget,
  owner: ShadowStorage,
) {
  requireScope(scope);
  const { ledger, space } = scope.model;
  const count = space.coordinates.length;
  admit(() => budget.checkDimension(count));
  admit(() =>
    budget.charge({
      work: ledger.groups.length + ledger.occurrences.length * (count + 1),
    }),
  );
  if (!applicableConjunction(scope)) return undefined;
  const derived = derive(scope, owner);
  if (!derived) return undefined;
  const { graph, max, proofs } = derived;
  const paths = boundedPaths(graph, max, budget);
  if (!paths) return undefined;
  if (paths.changed !== undefined)
    return {
      proposition: "empty",
      proof: {
        scope,
        rule: "linear",
        terms: positiveCycle(paths.predecessors, paths.changed).map((item) =>
          proofs.get(item)!,
        ),
      },
    } as const;
  const origin = paths.distances[0]!;
  const point = paths.distances
    .slice(1)
    .map((ticks) => q(BigInt(ticks - origin)));
  return {
    proposition: "nonempty",
    proof: { scope, rule: "membership", point },
  } as const;
}
