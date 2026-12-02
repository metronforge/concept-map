import type { MixedResult } from "./mixed-result.js";

/** Grid infeasibility may follow from rational uniqueness off the grid,
 * rather than from a Farkas contradiction over the rationals.
 */
export type MixedGridResult =
  | MixedResult
  | {
      status: "contradictory";
      singleton: Extract<MixedResult, { status: "determined" }>;
    };
