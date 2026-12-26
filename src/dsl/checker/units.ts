export const RATIO = Symbol("ratio");
export const UNIT_MISMATCH = Symbol("unit mismatch");

/** Undefined is unknown, even for a declared plain number. */
export type Unit = string | typeof RATIO | undefined;

export function commonUnit(
  left: Unit,
  right: Unit,
): Unit | typeof UNIT_MISMATCH {
  if (left !== undefined && right !== undefined && left !== right)
    return UNIT_MISMATCH;
  return left ?? right;
}

export function multipliedUnit(left: Unit, right: Unit): Unit {
  return left === RATIO ? right : right === RATIO ? left : undefined;
}

export function dividedUnit(left: Unit, right: Unit): Unit {
  if (right === undefined) return undefined;
  if (right === left) return RATIO;
  return right === RATIO ? left : undefined;
}

export function describeUnit(unit: Exclude<Unit, undefined>): string {
  return unit === RATIO ? "a ratio" : `in ${unit}`;
}
