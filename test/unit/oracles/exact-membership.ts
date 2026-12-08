// Qualification-only arithmetic. No imports from the compiler or producers.
export type Rational = readonly [numerator: bigint, denominator: bigint];
export type Point = readonly Rational[];

export const integer = (value: bigint): Rational => [value, 1n];

function positive(value: Rational): void {
  if (value[1] <= 0n) throw new RangeError("Expected a positive denominator");
}

function add(a: Rational, b: Rational): Rational {
  return [a[0] * b[1] + b[0] * a[1], a[1] * b[1]];
}

function multiply(a: Rational, b: Rational): Rational {
  return [a[0] * b[0], a[1] * b[1]];
}

export type Row = {
  readonly coefficients: Point;
  readonly right: Rational;
  readonly relation: "eq" | "le";
};

export type Formula =
  | Row
  | { readonly and: readonly Formula[] }
  | { readonly or: readonly Formula[] };

export function residual(row: Row, point: Point): Rational {
  if (row.coefficients.length !== point.length)
    throw new RangeError("Coordinates do not match the row");
  positive(row.right);
  return row.coefficients.reduce<Rational>(
    (sum, coefficient, i) => {
      positive(coefficient);
      positive(point[i]);
      return add(sum, multiply(coefficient, point[i]));
    },
    [-row.right[0], row.right[1]],
  );
}

/** Finite test formulas only. Empty conjunctions and disjunctions are allowed. */
export function member(formula: Formula, point: Point): boolean {
  point.forEach(positive);
  if ("and" in formula)
    return formula.and.every((child) => member(child, point));
  if ("or" in formula) return formula.or.some((child) => member(child, point));
  const [numerator] = residual(formula, point);
  return formula.relation === "eq" ? numerator === 0n : numerator <= 0n;
}

type AxisGrid = {
  readonly origin: Rational;
  readonly first: bigint;
  readonly last: bigint;
};

export type FiniteGrid = {
  readonly step: Rational;
  /** Coordinates are ordered. Endpoints are inclusive tick indices. */
  readonly axes: readonly AxisGrid[];
};

function validGrid(grid: FiniteGrid): void {
  positive(grid.step);
  if (grid.step[0] <= 0n) throw new RangeError("Expected a positive grid step");
  grid.axes.forEach(({ origin }) => positive(origin));
}

export function gridMember(grid: FiniteGrid, point: Point): boolean {
  validGrid(grid);
  if (point.length !== grid.axes.length) return false;
  return grid.axes.every(({ origin, first, last }, i) => {
    positive(point[i]);
    const [n, d] = add(point[i], [-origin[0], origin[1]]);
    const dividend = n * grid.step[1];
    const divisor = d * grid.step[0];
    return (
      dividend % divisor === 0n &&
      dividend >= first * divisor &&
      dividend <= last * divisor
    );
  });
}

/** Exhaustion establishes only the absence of points in this declared box. */
export function* gridMembers(
  formula: Formula,
  grid: FiniteGrid,
): Generator<Point> {
  validGrid(grid);
  function* visit(prefix: Point): Generator<Point> {
    const axis = grid.axes[prefix.length];
    if (!axis) {
      if (member(formula, prefix)) yield prefix;
      return;
    }
    for (let tick = axis.first; tick <= axis.last; tick++) {
      yield* visit([
        ...prefix,
        add(axis.origin, multiply(grid.step, integer(tick))),
      ]);
    }
  }
  yield* visit([]);
}
