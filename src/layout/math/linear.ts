import { ratio } from "./rational.js";
import type { Rational } from "./rational.js";

/** An internal integer equality; constants use the caller's coordinate unit. */
export interface LinearRelation {
  kind: "linear";
  terms: { variable: string; coefficient: number | bigint }[];
  constant: number | bigint;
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
