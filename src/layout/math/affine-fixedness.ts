import { classifyByBounds } from "./affine-bounds.js";
import { fixedByEqualities } from "../relations/affine-state.js";
import type { Rational } from "../relations/rational.js";
import {
  account,
  retain,
  useBudget,
  type Unfinished,
} from "./affine-account.js";
import { withWitnessBorrow, type AffineWitness } from "./affine-feasibility.js";
import type { WeightedOccurrence } from "./affine-reduction.js";

type Fixedness =
  | NonNullable<ReturnType<typeof classifyByBounds>>
  | {
      readonly kind: "fixed-candidate";
      readonly value: Readonly<Rational>;
      readonly terms: readonly WeightedOccurrence[];
      readonly release: () => void;
    }
  | {
      readonly kind: "unsupported";
      readonly reason: "variation-not-certified";
    }
  | Unfinished;

/** Preserve the previously produced point even when classification cannot finish. */
export function affineFixedness(witness: AffineWitness, axis: number) {
  const result = withWitnessBorrow(witness, (input) => {
    const { budget, state, view } = input;
    if (!Number.isInteger(axis) || axis < 0 || axis >= state.point.length)
      throw new RangeError("Unknown coordinate");
    return account<Fixedness>(() => {
      useBudget(() =>
        budget.charge({ work: state.kernel.length + state.rows.length + 1 }),
      );
      if (state.kernel.some((column) => column[axis]!.numerator !== 0n))
        return (
          classifyByBounds(input, witness, axis) ?? {
            kind: "unsupported",
            reason: "variation-not-certified",
          }
        );
      return retain(budget, 3n * BigInt(state.rows.length) + 1n, (release) => {
        const fixed = fixedByEqualities(state, axis);
        if (!fixed) throw new Error("Inconsistent equality fixedness");
        return {
          kind: "fixed-candidate",
          value: fixed.value,
          terms: Object.freeze(
            fixed.combination.map(({ row, weight }) =>
              Object.freeze({ occurrence: view.equalities[row]!, weight }),
            ),
          ),
          release,
        };
      });
    });
  });
  return { witness, result };
}
