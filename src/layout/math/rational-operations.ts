import { add, divide, multiply, negate } from "./rational.js";

/** The two exact kernels can also run with per-operation admission. */
export type RationalOperations = Readonly<{
  add: typeof add;
  divide: typeof divide;
  multiply: typeof multiply;
  negate: typeof negate;
}>;

export const exactOperations: RationalOperations = {
  add,
  divide,
  multiply,
  negate,
};
