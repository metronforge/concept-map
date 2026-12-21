/**
 * The joint search for arrows (ADR 0035). When required hints are placed but
 * an arrow cannot be routed, a box in the corridor between its ends is a pair to
 * choose a side for, like two boxes in a conflict: it is kept apart from one
 * end of the arrow on one axis, in one order. Sides closer to the placed
 * drawing are tried first, with a bounded number of placements.
 */
import type { RelationHint, Route } from "./relation-selection.js";
import { solve } from "./relation-selection.js";
import { sides } from "./relations/stated-joint.js";
import type { Box, Side, StatedInput } from "./relations/stated-types.js";
import type { LayoutResult } from "./types.js";

/** Placements and routings the search may try for one refusal. Nine kept
 * every rescue measured on 40 random 100-node maps (#408). */
const BUDGET = 9;

type Ends = (arrow: string) => readonly [string, string] | undefined;
type Boxes = LayoutResult["nodes"];

/** Whether box b reaches into the open rectangle spanned by boxes p and q,
 * the corridor any route between them has to cross. */
function inCorridor(p: Box, q: Box, b: Box): boolean {
  return [0, 1].every((i) => {
    const low = Math.min(p[i]!, q[i]!);
    const high = Math.max(p[i]! + p[i + 2]!, q[i]! + q[i + 2]!);
    return b[i]! < high && b[i]! + b[i + 2]! > low;
  });
}

/** Pairs of a box across an unrouted arrow and the arrow's ends. */
function blockedPairs(boxes: Boxes, conflicts: readonly string[], ends: Ends) {
  return conflicts.flatMap((arrow) => {
    const [u, v] = ends(arrow) ?? [];
    if (!u || !v || !boxes[u] || !boxes[v]) return [];
    return Object.entries(boxes)
      .filter(
        ([w, box]) => w !== u && w !== v && inCorridor(boxes[u], boxes[v], box),
      )
      .flatMap(([w]) => [[w, u].sort().join("|"), [w, v].sort().join("|")]);
  });
}

/** Whether a side already holds in the drawing: nothing to try. */
function holds(boxes: Boxes, key: string, { axis, first }: Side): boolean {
  const [u, v] = key.split("|") as [string, string];
  const second = first === u ? v : u;
  const i = axis === "x" ? 0 : 1;
  return boxes[first]![i]! + boxes[first]![i + 2]! <= boxes[second]![i]!;
}

/** A routed drawing that keeps every required hint, or undefined. Breadth
 * first: every single change of side is tried before any pair of changes. */
export function routeSides(
  input: StatedInput,
  accepted: readonly RelationHint[],
  route: Route,
  refused: { boxes: Boxes; conflicts: readonly string[] },
  ends: Ends,
): LayoutResult | undefined {
  let budget = BUDGET;
  let level = [{ chosen: input.sides ?? new Map<string, Side>(), at: refused }];
  while (level.length && budget > 0) {
    const next: typeof level = [];
    for (const { chosen, at } of level) {
      const pairs = [...new Set(blockedPairs(at.boxes, at.conflicts, ends))];
      for (const key of pairs.filter((pair) => !chosen.has(pair)))
        for (const side of sides(at.boxes, key)) {
          if (holds(at.boxes, key, side)) continue;
          if (budget-- <= 0) return;
          const tried = new Map(chosen).set(key, side);
          const placed = solve({ ...input, sides: tried }, [...accepted]);
          if (placed.status !== "placed") continue;
          const boxes: Boxes = Object.fromEntries(
            Object.entries(placed.boxes).map(([id, box]) => [id, [...box]]),
          ) as Boxes;
          const routed = route(boxes);
          if (!routed.conflicts) continue;
          if (!routed.conflicts.length) return routed.result;
          next.push({
            chosen: tried,
            at: { boxes, conflicts: routed.conflicts },
          });
        }
    }
    level = next;
  }
}
