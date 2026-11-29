import { bendCount } from "./sketch-bends.js";
import { rankTick } from "./relations/sketch-ranks.js";
import type { LayoutProblem } from "./problem.js";
import type { LayoutResult } from "./types.js";

export function sketchOrder(
  problem: LayoutProblem,
  nodes: LayoutResult["nodes"],
): number {
  const direction = problem.constraints.find((c) => c.kind === "direction");
  const cross = direction?.direction === "right" ? 1 : 0;
  const rank = 1 - cross;
  const pins = problem.constraints.filter(
    (c): c is Extract<typeof c, { kind: "pin" }> =>
      c.kind === "pin" && c.strength === "preferred",
  );
  let matching = 0;
  for (const [index, first] of pins.entries())
    for (const second of pins.slice(index + 1)) {
      if (rankTick(first.position[rank]) !== rankTick(second.position[rank]))
        continue;
      const hand = Math.sign(first.position[cross] - second.position[cross]);
      const a = nodes[first.node];
      const b = nodes[second.node];
      const drawn = Math.sign(
        a[cross] + a[cross + 2] / 2 - b[cross] - b[cross + 2] / 2,
      );
      if (hand && hand === drawn) matching++;
    }
  return matching;
}
/** Compare the shape of a sketch independently of its origin. */
export function translatedPinDistance(
  problem: LayoutProblem,
  result: LayoutResult,
): number {
  const offsets = problem.constraints.flatMap((hint) => {
    if (hint.kind !== "pin" || hint.strength !== "preferred") return [];
    const [x, y, width, height] = result.nodes[hint.node];
    return [
      [x + width / 2 - hint.position[0], y + height / 2 - hint.position[1]],
    ];
  });
  if (!offsets.length) return 0;
  const meanX = offsets.reduce((sum, [x]) => sum + x, 0) / offsets.length;
  const meanY = offsets.reduce((sum, [, y]) => sum + y, 0) / offsets.length;
  return offsets.reduce(
    (sum, [x, y]) => sum + Math.hypot(x - meanX, y - meanY),
    0,
  );
}

export function meritsSketchCheck(
  problem: LayoutProblem,
  orderGain: number,
  best: LayoutResult,
  option: LayoutResult,
): boolean {
  const bends = bendCount(option);
  const bestBends = bendCount(best);
  return (
    (orderGain >= 0 && bends < bestBends) ||
    (orderGain > 0 && bends <= bestBends + 4) ||
    (orderGain === 0 &&
      bends === bestBends &&
      translatedPinDistance(problem, option) <
        translatedPinDistance(problem, best))
  );
}
