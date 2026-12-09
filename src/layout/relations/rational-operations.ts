import { add, divide, multiply, negate, type Rational } from "./rational.js";

/** The two exact kernels can also run with per-operation admission. */
export type RationalOperations = Readonly<{
  add: typeof add;
  divide: typeof divide;
  multiply: typeof multiply;
  negate: typeof negate;
  /** Optional implementation for trusted, dimension-matched affine vectors. */
  dot?: (a: readonly Rational[], b: readonly Rational[]) => Rational;
}>;

export const exactOperations: RationalOperations = {
  add,
  divide,
  multiply,
  negate,
};
