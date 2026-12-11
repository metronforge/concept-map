import { gridNearest } from "../math/space.js";
import type { Box, StatedInput, StatedOutcome } from "./stated-types.js";

const shifted = (
  boxes: Record<string, Box>,
  dx: number,
  dy: number,
): Record<string, Box> =>
  Object.fromEntries(
    Object.entries(boxes).map(([id, [x, y, w, h]]) => [
      id,
      [x + dx, y + dy, w, h] as Box,
    ]),
  );

/** Without pins nothing in the input is absolute, so solve in a frame whose
 * origin is the grid point nearest the drawing's top-left corner and move
 * the result back. Every choice the solver makes from absolute coordinates
 * (a rational vertex, a rounding) then moves with the engine drawing:
 * translating the drawing by a grid vector translates the result. */
export function inEngineFrame(
  input: StatedInput,
  solve: (input: StatedInput) => StatedOutcome,
): StatedOutcome {
  const boxes = Object.values(input.boxes);
  if (input.pins.length || !boxes.length) return solve(input);
  const dx = gridNearest(Math.min(...boxes.map((b) => b[0])));
  const dy = gridNearest(Math.min(...boxes.map((b) => b[1])));
  if (dx === 0 && dy === 0) return solve(input);
  const framed = shifted(input.boxes, -dx, -dy);
  const outcome = solve({
    ...input,
    boxes: framed,
    conditionalShift: [dx, dy],
  });
  if (outcome.status !== "placed") return outcome;
  // Unmoved coordinates keep their exact input value (signed zero included).
  const back = (id: string, k: 0 | 1, d: number) =>
    outcome.boxes[id][k] === framed[id]?.[k]
      ? input.boxes[id][k]
      : outcome.boxes[id][k] + d;
  return {
    ...outcome,
    boxes: Object.fromEntries(
      Object.entries(outcome.boxes).map(([id, [, , w, h]]) => [
        id,
        [back(id, 0, dx), back(id, 1, dy), w, h] as Box,
      ]),
    ),
  };
}
