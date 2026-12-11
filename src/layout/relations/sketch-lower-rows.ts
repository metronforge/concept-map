import type { Formula } from "../math/formula.js";
import type { LayoutResult } from "../types.js";
import { useBudget } from "../math/affine-account.js";
import type { Budget } from "../math/budget.js";
import {
  createScope,
  originalDomain,
  withConditionalAssumptions,
  type Scope,
} from "../math/scope.js";
import type { RelationGraph, RelationSystem } from "../math/types.js";
import { ratio } from "../math/rational.js";

function zeroAnchor(
  { id, variable, position }: RelationSystem["anchors"][number],
  axis?: 0 | 1,
) {
  if (position !== 0) return false;
  if (axis !== undefined)
    return id === "cross-origin" && variable === "$cross-origin";
  const names = [
    "x.rank-origin",
    "y.rank-origin",
    "x.cross-origin",
    "y.cross-origin",
  ];
  return names.includes(id) && variable === `${id.slice(0, 2)}$${id.slice(2)}`;
}

/** Graph origin zero and the two explicit zero anchors are eliminated.
 * No other synthetic vertex is assumed to have a coordinate lift. */
export function sketchCoordinates(
  parent: Scope,
  system: RelationSystem,
  graph: RelationGraph,
  axis?: 0 | 1,
) {
  const indices = new Map(
    parent.model.space.coordinates.map(({ id }, i) => [id, i]),
  );
  const zeroAnchors = new Set(
    system.anchors
      .filter((anchor) => zeroAnchor(anchor, axis))
      .map(({ variable }) => variable),
  );
  const vertices = [-1];
  for (const name of graph.variables) {
    if (zeroAnchors.has(name)) {
      vertices.push(-1);
      continue;
    }
    if (axis === undefined && name[1] !== ".") return;
    const index = indices.get(
      JSON.stringify(
        axis === undefined
          ? [name.slice(2), name[0]]
          : [name, axis === 0 ? "x" : "y"],
      ),
    );
    if (index === undefined) return;
    vertices.push(index);
  }
  return vertices;
}

export function sketchLowerRows(
  budget: Budget,
  dimension: number,
  graph: RelationGraph,
  vertices: readonly number[],
  flows: readonly number[],
) {
  const occurrences = [];
  const weights = [];
  let contribution = 0n;
  for (const [i, { from, to, weight }] of graph.edges.entries()) {
    const flow = flows[i]!;
    if (!Number.isSafeInteger(flow) || flow < 0) return;
    if (flow === 0) continue;
    useBudget(() => budget.arithmetic(108, 128n, 2));
    const coefficients = Array<bigint>(dimension).fill(0n);
    const a = vertices[from]!,
      b = vertices[to]!;
    if (a >= 0) coefficients[a]! += 1n;
    if (b >= 0) coefficients[b]! -= 1n;
    contribution += BigInt(flow) * BigInt(weight);
    weights.push(ratio(BigInt(flow)));
    occurrences.push({
      id: `graph:${i}`,
      origin: `conditional-sketch:${i}`,
      row: {
        coefficients: coefficients.map((value) => ratio(value)),
        bound: ratio(-BigInt(weight)),
        relation: "le",
      },
    });
  }
  return { occurrences, weights, contribution };
}

export function supportVector(
  dimension: number,
  vertices: readonly number[],
  coefficients: bigint[],
) {
  const values = Array<bigint>(dimension).fill(0n);
  for (const [index, axis] of vertices.entries())
    if (axis >= 0) values[axis]! += coefficients[index]!;
  return values.map((value) => ratio(value));
}

export function liftedGraphPoint(
  graph: RelationGraph,
  vertices: readonly number[],
  boxes: LayoutResult["nodes"],
  axis?: 0 | 1,
) {
  return [
    0,
    ...graph.variables.map((id, i) =>
      vertices[i + 1]! < 0
        ? 0
        : (boxes[axis === undefined ? id.slice(2) : id]?.[
            axis ?? (id[0] === "x" ? 0 : 1)
          ] ?? NaN) * 64,
    ),
  ];
}

export function lowerTerms(
  branch: Formula,
  weights: ReturnType<typeof ratio>[],
) {
  const restriction = branch.kind === "and" && branch.children[1];
  if (!restriction || restriction.kind !== "and") return [];
  return restriction.children.map((atom, index) => ({
    occurrence: (atom as Extract<Formula, { kind: "atom" }>).occurrence,
    weight: weights[index],
  }));
}

/** Read only the original coordinates and graph premises of the lower bound. */
export function lowerScope(
  parent: Scope,
  rows: NonNullable<ReturnType<typeof sketchLowerRows>>,
) {
  const { space } = parent.model;
  const rational = createScope(
    parent.model,
    originalDomain(space, { kind: "rational" }),
  );
  const rowSlots = rows.occurrences.length * (space.coordinates.length + 6) + 4;
  return withConditionalAssumptions(
    rational,
    {
      occurrences: rows.occurrences,
      formula: {
        kind: "and",
        children: rows.occurrences.map(({ id }) => ({
          kind: "atom",
          occurrence: id,
        })),
      },
    },
    rowSlots,
  );
}
