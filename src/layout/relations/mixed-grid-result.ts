import type { MixedResult } from "./mixed-result.js";

/** Grid infeasibility may follow from rational uniqueness off the grid or an
 * indivisible input equality, rather than a rational Farkas contradiction.
 */
export type MixedGridResult =
  | MixedResult
  | {
      status: "contradictory";
      singleton: Extract<MixedResult, { status: "determined" }>;
    }
  | {
      status: "contradictory";
      indivisibleEquality: number;
    };
