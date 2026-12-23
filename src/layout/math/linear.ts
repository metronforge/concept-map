import { ratio } from "./rational.js";
import type { Rational } from "./rational.js";

/** An internal integer equality; constants use the caller's coordinate unit. */
export interface LinearRelation {
  kind: "linear";
  terms: { variable: string; coefficient: number | bigint }[];
  constant: number | bigint;
  /** How far a drawn grid point may miss the constant. Contradictions are
   * always judged on the exact row. */
  slack?: number;
}

/** An exact rational from a safe integer or a bigint. */
export function integer(value: number | bigint): Rational {
  if (typeof value === "bigint") return ratio(value);
  if (!Number.isSafeInteger(value))
    throw new RangeError(
      "Linear coefficients and constants must be safe integers",
    );
  return ratio(BigInt(value));
}
