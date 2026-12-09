import type { SourceMap } from "../../schema.js";
import { EMPTY_LANE_EXTENT } from "../lane-policy.js";
import type { Budget } from "../math/budget.js";
import type { Formula, Occurrence } from "../math/formula.js";
import { exactTicks } from "../relations/space.js";
import type { CompiledSource } from "../shadow/compile.js";
import { laneGroupId } from "../shadow/lane-rows.js";
import { admit } from "../shadow/work.js";

type Group = CompiledSource["model"]["ledger"]["groups"][number];

function matches(
  occurrence: Occurrence,
  index: number,
  origin: string,
  bound: bigint,
  from: number,
  to: number,
  width: number,
) {
  const { row } = occurrence;
  return (
    occurrence.id === `${laneGroupId}#${index}` &&
    occurrence.origin === origin &&
    row.relation === "le" &&
    row.bound.denominator === 1n &&
    row.bound.numerator === bound &&
    row.coefficients.length === width &&
    row.coefficients.every(
      ({ numerator, denominator }, k) =>
        denominator === 1n &&
        numerator === (k === from ? 1n : k === to ? -1n : 0n),
    )
  );
}

function replayPair(
  pair: {
    earlier: readonly number[];
    later: readonly number[];
    empty: number;
    origin: string;
  },
  replay: {
    children: readonly Formula[];
    axis: 0 | 1;
    nodes: CompiledSource["measurement"]["nodes"];
    budget: Budget;
  },
  index: number,
): number | undefined {
  const { children, axis, nodes, budget } = replay;
  for (const from of pair.earlier)
    for (const to of pair.later) {
      admit(() => budget.charge({ work: 2 * nodes.length + 1 }));
      const child = children[index];
      const width = exactTicks(nodes[from]!.attachment[axis]);
      if (width === undefined || child?.kind !== "atom") return undefined;
      const bound =
        -width - BigInt(64 * EMPTY_LANE_EXTENT) * BigInt(pair.empty);
      if (
        !matches(
          child.occurrence,
          index++,
          pair.origin,
          bound,
          2 * from + axis,
          2 * to + axis,
          2 * nodes.length,
        )
      )
        return undefined;
    }
  return index;
}

function replayPairs(
  source: SourceMap,
  compilation: CompiledSource,
  children: readonly Formula[],
  ids: readonly string[],
  budget: Budget,
) {
  const nodes = compilation.measurement.nodes;
  const members = ids.map((id) =>
    nodes.flatMap((node, i) => (source.nodes[node.id]?.lane === id ? [i] : [])),
  );
  const axis = source.direction === "right" ? 0 : 1;
  const name = axis === 0 ? "x" : "y";
  const replay = { children, axis, nodes, budget } as const;
  let index = 0;
  for (const [j, later] of members.entries())
    for (let i = 0; i < j; i++) {
      const earlier = members[i]!;
      if (!earlier.length || !later.length) continue;
      admit(() => budget.charge({ work: j - i }));
      const empty = members
        .slice(i + 1, j)
        .filter((list) => !list.length).length;
      const origin = `${laneGroupId}:${name}:lane-separation:${JSON.stringify([ids[i], ids[j]])}`;
      const after = replayPair(
        { earlier, later, empty, origin },
        replay,
        index,
      );
      if (after === undefined) return false;
      index = after;
    }
  return children.length === index;
}

/** Rebuild declared order from frozen source. Engine lanes are never consulted. */
function correspondsLanes(
  source: SourceMap,
  compilation: CompiledSource,
  group: Group | undefined,
  budget: Budget,
) {
  const ids = Object.keys(source.lanes);
  if (group?.id !== laneGroupId || group.formula.kind !== "and") return false;
  const count = compilation.measurement.nodes.length;
  admit(() => budget.charge({ work: ids.length * (ids.length + count + 1) }));
  const lease = admit(() => budget.allocate(2 * ids.length + count));
  try {
    return replayPairs(
      source,
      compilation,
      group.formula.children,
      ids,
      budget,
    );
  } finally {
    lease.release();
  }
}

export function correspondsLaneTail(
  source: SourceMap,
  compilation: CompiledSource,
  position: number,
  budget: Budget,
) {
  const { groups } = compilation.model.ledger;
  return Object.keys(source.lanes).length
    ? position + 1 === groups.length &&
        correspondsLanes(source, compilation, groups[position], budget)
    : position === groups.length;
}
