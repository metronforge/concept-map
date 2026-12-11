import type { BindSketch } from "./sketch-program.js";
import type { LayoutProblem } from "../problem.js";
import type { LayoutResult } from "../types.js";
import { alignLaneRanks } from "./align-lanes.js";
import { applyRelations } from "./apply.js";
import { crossRelations } from "./cross.js";
import { optimiseAligned } from "./optimise.js";
import { solveRelations } from "../math/solve.js";
import { gridUp } from "../math/space.js";
import { pinAnchors } from "./pin-anchors.js";

/** Grow only the trailing cross boundary, retaining the engine's padding.
 * Empty lanes retain their cross extents, even when rank order moves them.
 */
function widenLanes(
  problem: LayoutProblem,
  original: LayoutResult,
  nodes: LayoutResult["nodes"],
  lanes: LayoutResult["lanes"],
  cross: 0 | 1,
): LayoutResult["lanes"] {
  return Object.fromEntries(
    Object.entries(lanes).map(([id, box]) => {
      const members = problem.nodes.filter((n) => n.lane === id);
      const end = (b: number[]) => b[cross] + b[cross + 2];
      const before = members.map((n) => end(original.nodes[n.id]));
      const after = members.map((n) => end(nodes[n.id]));
      const growth = members.length
        ? Math.max(...after) - Math.max(...before)
        : 0;
      if (growth <= 0) return [id, box];
      const next = [...box] as typeof box;
      const padding = end(box) - Math.max(...before);
      // Round a grown extent outward on the relation grid, so subtraction
      // cannot put a fractional node just outside its containing lane.
      next[cross + 2] = gridUp(Math.max(...after) + padding - box[cross]);
      return [id, next];
    }),
  );
}

/** The engine's cross order is a branch assumption (tier 3). When it leaves no
 * room for a required pin, order the pinned boxes at their pins; failing that,
 * put every free box after the pinned ones: free boxes are bounded only from
 * below, so that order always has room.
 */
function crossOrders(
  problem: LayoutProblem,
  boxes: LayoutResult["nodes"],
  cross: 0 | 1,
): LayoutResult["nodes"][] {
  const pins = pinAnchors(problem, boxes, cross);
  if (!pins.length) return [boxes];
  const at = (id: string, position: number) => {
    const box = [...boxes[id]] as (typeof boxes)[string];
    box[cross] = position;
    return [id, box] as const;
  };
  const pinned = new Map(pins.map((pin) => [pin.variable, pin.position]));
  const ids = Object.keys(boxes);
  const atPins = Object.fromEntries(
    ids.map((id) => at(id, pinned.get(id) ?? boxes[id][cross])),
  );
  const free = ids.filter((id) => !pinned.has(id));
  const end = Math.max(
    ...pins.map((pin) => pin.position + boxes[pin.variable][cross + 2]),
  );
  const start = Math.min(...free.map((id) => boxes[id][cross]));
  const after = Object.fromEntries(
    ids.map((id) =>
      at(id, pinned.get(id) ?? end + 1 + boxes[id][cross] - start),
    ),
  );
  return [boxes, atPins, after];
}

type Ranked = Pick<LayoutResult, "nodes" | "lanes">;

/** Solve the cross axis in the first order that has room for every pin.
 *
 * The final throw is unreachable. In the last order every free box comes
 * after every pinned one. Pinned boxes are fixed by their anchors and pinned
 * pairs are not separated, so no row bounds a pinned box; every row into a
 * free box is a lower bound (from the origin, a pinned box or an earlier free
 * box) along an acyclic order, and free boxes have no upper bound. Such a
 * system is always solvable. The monotonicity test
 * (test/unit/layout/monotone-required.slow.test.ts) fails on this error.
 */
function alignCross(
  problem: LayoutProblem,
  original: LayoutResult,
  ranked: Ranked,
  nodeGap: number,
  cross: 0 | 1,
  bind?: BindSketch,
) {
  for (const order of crossOrders(problem, ranked.nodes, cross)) {
    const system = crossRelations(
      problem,
      ranked.nodes,
      nodeGap,
      undefined,
      ranked.nodes,
      order,
    );
    const solution = solveRelations(system);
    const aligned = applyRelations(system, solution, ranked.nodes, cross);
    if (aligned.status === "contradictory") continue;
    const nodes = optimiseAligned(
      problem,
      system,
      solution,
      aligned.nodes,
      cross,
      bind,
    );
    return {
      ...aligned,
      nodes,
      lanes: widenLanes(problem, original, nodes, ranked.lanes, cross),
    };
  }
  // Unreachable: the last order is always solvable (see above).
  throw new Error("Internal cross-axis separation contradiction");
}

/** Apply both axes and containing lanes before the caller reroutes arrows. */
export function alignLayout(
  problem: LayoutProblem,
  original: LayoutResult,
  rankGap: number,
  nodeGap: number,
  bind?: BindSketch,
) {
  const ranked = alignLaneRanks(problem, original, rankGap);
  if (ranked.status === "contradictory") return ranked;
  if (
    !problem.constraints.some(
      (c) =>
        c.kind === "sameRank" ||
        (c.kind === "pin" && c.strength === "required"),
    )
  )
    return ranked;
  const direction = problem.constraints.find((c) => c.kind === "direction");
  const cross = direction?.direction === "right" ? 1 : 0;
  return alignCross(problem, original, ranked, nodeGap, cross, bind);
}
