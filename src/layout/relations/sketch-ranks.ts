import type { Constraint, LayoutProblem } from "../problem.js";
import { ticksNearest } from "../math/space.js";

export const rankTick = ticksNearest;

/** Pin centres on the same solver tick describe a preferred rank. */
export function sketchRanks(problem: LayoutProblem, rank: 0 | 1): Constraint[] {
  const groups = new Map<number, Set<string>>();
  for (const hint of problem.constraints) {
    if (hint.kind !== "pin" || hint.strength !== "preferred") continue;
    const tick = rankTick(hint.position[rank]);
    const group = groups.get(tick) ?? new Set<string>();
    group.add(hint.node);
    groups.set(tick, group);
  }
  return [...groups].flatMap(([tick, members]) =>
    members.size < 2
      ? []
      : [
          {
            kind: "sameRank",
            strength: "preferred",
            path: `sketch.rank.${tick}`,
            nodes: [...members],
          },
        ],
  );
}
