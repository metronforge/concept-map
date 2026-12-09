import { add, multiply, ratio } from "../relations/rational.js";
import type { Budget, StorageLease } from "./budget.js";
import type { Formula, Occurrence } from "./formula.js";
import { array, arrayLength, field, record } from "./input.js";
import type { Evidence, Retain } from "./proof-receipt.js";
import { admit, arithmetic } from "./proof-work.js";
import type { Scope } from "./scope.js";
import type { AffineRow, ExactRational, ExactVector } from "./values.js";

export function readScalar(budget: Budget, input: unknown) {
  const value = record(input);
  const numerator = field(value, "numerator");
  const denominator = field(value, "denominator");
  if (typeof numerator !== "bigint" || typeof denominator !== "bigint")
    throw new TypeError("Expected bigint rational terms");
  arithmetic(budget, [{ numerator, denominator }], 1, 0);
  return Object.freeze(ratio(numerator, denominator));
}

function satisfies(
  budget: Budget,
  row: AffineRow,
  point: ExactVector,
): boolean {
  const { coefficients } = row;
  const scanBlock = 64;
  let sum = ratio(0n);
  for (let start = 0; start < coefficients.length; start += scanBlock) {
    // Charge and poll before each bounded scan, even for all-zero blocks.
    const end = Math.min(start + scanBlock, coefficients.length);
    admit(() => budget.charge({ work: end - start }));
    for (let axis = start; axis < end; axis++) {
      const coefficient = coefficients[axis]!;
      // An issued row is exact and owned. A zero contributes no arithmetic.
      if (coefficient.numerator === 0n) continue;
      const value = point[axis]!;
      arithmetic(budget, [coefficient, value, sum], 3, 1);
      sum = add(sum, multiply(coefficient, value));
    }
  }
  arithmetic(budget, [sum, row.bound], 2, 0);
  const left = sum.numerator * row.bound.denominator;
  const right = row.bound.numerator * sum.denominator;
  return row.relation === "eq" ? left === right : left <= right;
}

function primitive(
  budget: Budget,
  node: Formula,
  point: ExactVector,
  premise: (item: Occurrence) => void,
): boolean | undefined {
  switch (node.kind) {
    case "true":
      return true;
    case "false":
      return false;
    case "atom":
      premise(node.occurrence);
      return satisfies(budget, node.occurrence.row, point);
    default:
      return undefined;
  }
}

interface Frame {
  readonly node: Extract<Formula, { kind: "and" | "or" }>;
  readonly lease: StorageLease;
  index: number;
}

function next(stack: Frame[], value: boolean): Formula | boolean {
  let frame = stack.at(-1);
  while (frame) {
    if (
      value === (frame.node.kind === "and") &&
      frame.index < frame.node.children.length
    )
      return frame.node.children[frame.index++]!;
    frame.lease.release();
    stack.pop();
    frame = stack.at(-1);
  }
  return value;
}

function formulaHolds(
  budget: Budget,
  root: Formula,
  point: ExactVector,
  premise: (item: Occurrence) => void,
): boolean {
  const stack: Frame[] = [];
  let current: Formula | boolean = root;
  try {
    while (typeof current !== "boolean") {
      admit(() => budget.charge({ booleanNodes: 1, proofSteps: 1 }));
      if (current.kind === "and" || current.kind === "or") {
        const child: Formula | undefined = current.children[0];
        if (child) {
          stack.push({
            node: current,
            index: 1,
            lease: admit(() => budget.allocate(1)),
          });
          current = child;
        } else {
          current = next(stack, current.kind === "and");
        }
      } else {
        current = next(stack, primitive(budget, current, point, premise)!);
      }
    }
    return current;
  } finally {
    for (const frame of stack) frame.lease.release();
  }
}

function onGrid(budget: Budget, scope: Scope, point: ExactVector): boolean {
  if (scope.domain.kind === "rational") return true;
  const { step } = scope.domain;
  return point.every((value) => {
    arithmetic(budget, [value, step], 2, 0);
    return (
      (value.numerator * step.denominator) %
        (value.denominator * step.numerator) ===
      0n
    );
  });
}

export function replayMembership(
  budget: Budget,
  scope: Scope,
  raw: unknown,
  retain: Retain,
  rationalRelaxation = false,
): Evidence | undefined {
  const input = array(raw);
  const dimension = scope.model.space.coordinates.length;
  if (arrayLength(input) !== dimension) return undefined;
  admit(() => budget.checkDimension(dimension));
  retain(dimension + 1);
  const point: ExactRational[] = [];
  const premises: Occurrence[] = [];
  const premise = (item: Occurrence) => {
    retain(1);
    premises.push(item);
  };
  for (let axis = 0; axis < dimension; axis++)
    point.push(readScalar(budget, field(input, axis)));
  const holds = (formula: Formula) =>
    formulaHolds(budget, formula, point, premise);
  if (
    (!rationalRelaxation && !onGrid(budget, scope, point)) ||
    !scope.model.ledger.groups.every(({ formula }) => holds(formula)) ||
    !holds(scope.branch) ||
    !holds(scope.selection)
  )
    return undefined;
  return Object.freeze({
    kind: "member",
    point: Object.freeze(point),
    premises: Object.freeze(premises),
  });
}
