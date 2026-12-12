import { viewport } from "../../schema/viewport.js";
import type { Rect, Vec } from "./plane.js";

/** The drawn shapes this check reads (a structural subset of `Drawn`). */
interface Shapes {
  nodes: { id: string; box: Rect }[];
  labels: { id: string; box: Rect }[];
  edges: { id: string; lines: Vec[][] }[];
  steps: { id: string; at: Vec }[];
  nodeSteps: { id: string; at: Vec }[];
  callouts: { id: string; at: Vec }[];
}

/**
 * Supported magnitude of every drawn coordinate and derived extent, in map
 * units. Within it, sums, differences and the dot and cross products used by
 * contact checks stay finite and keep well under 1/128 unit of rounding.
 */
export const COORDINATE_LIMIT = 1e9;

const supported = (n: number) =>
  Number.isFinite(n) && Math.abs(n) <= COORDINATE_LIMIT;

function inside(what: string, values: readonly number[]) {
  if (!values.every(supported))
    throw new RangeError(
      `check: ${what} has coordinates outside ±${COORDINATE_LIMIT} map units or not finite`,
    );
}

const point = (what: string, p: Vec) => inside(what, p);

/** Reject drawn shapes whose coordinates or extents leave the supported domain. */
export function requireFiniteDrawing<T extends Shapes>(
  shapes: T,
  viewBox: Parameters<typeof viewport>[0],
): T {
  const [x, y, w, h] = viewport(viewBox);
  inside("viewBox", [x, y, w, h, x + w, y + h]);
  for (const { id, box } of [...shapes.nodes, ...shapes.labels]) {
    const [x, y, w, h] = box;
    inside(`box “${id}”`, [x, y, w, h, x + w, y + h]);
  }
  for (const edge of shapes.edges)
    edge.lines.flat().forEach((p) => point(`edge “${edge.id}”`, p));
  for (const step of [...shapes.steps, ...shapes.nodeSteps, ...shapes.callouts])
    point(`step “${step.id}”`, step.at);
  return shapes;
}
