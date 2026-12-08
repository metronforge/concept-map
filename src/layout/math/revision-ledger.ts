import { requireBudget, type Budget, type StorageLease } from "./budget.js";
import type { Formula, Occurrence } from "./formula.js";
import { array, arrayLength, field, identifier } from "./input.js";
import {
  createModel,
  requireModel,
  type Ledger,
  type Model,
} from "./ledger.js";
import { allowed, type Control } from "./resource-values.js";
import type { ExactRational } from "./values.js";

type Denied = Exclude<Control<never>, { kind: "allowed" }>;

const stoppedEdits = new WeakMap<object, Denied>();

function requireAllowance<T>(status: Control<T>): T {
  if (status.kind !== "allowed") {
    const stop = {};
    stoppedEdits.set(stop, status);
    throw stop;
  }
  return status.value;
}

/** Meter both the reconstruction input and the F constructor's owned copy. */
function scratch(budget: Budget, leases: StorageLease[]) {
  return (slots: number, booleanNodes = 0) => {
    requireAllowance(budget.charge({ work: slots, booleanNodes }));
    leases.push(requireAllowance(budget.allocate(slots)));
  };
}

type Meter = ReturnType<typeof scratch>;

type InputFormula =
  | { kind: "true" | "false" }
  | { kind: "atom"; occurrence: string }
  | { kind: "and" | "or"; children: InputFormula[] };

function copyRoot(
  root: Formula,
  copy: Map<Formula, InputFormula>,
  retained: Set<Occurrence>,
  meter: Meter,
): InputFormula {
  const stack = [root];
  while (stack.length > 0) {
    const node = stack.pop()!;
    if (copy.has(node)) continue;
    if ("children" in node) {
      meter(6 + 3 * node.children.length, 1);
      const children: InputFormula[] = [];
      copy.set(node, { kind: node.kind, children });
      // Create child shells before linking. Constructor F preserves a shared
      // constant-only subtree without expanding all paths through it.
      for (const child of node.children) {
        if (!copy.has(child)) stack.push(child);
      }
    } else if ("occurrence" in node) {
      meter(8, 1);
      retained.add(node.occurrence);
      copy.set(node, { kind: "atom", occurrence: node.occurrence.id });
    } else {
      meter(3, 1);
      copy.set(node, { kind: node.kind });
    }
  }
  return copy.get(root)!;
}

function withdrawalSet(values: readonly string[], meter: Meter) {
  const input = array(values);
  const length = arrayLength(input);
  const ids = new Set<string>();
  for (let i = 0; i < length; i++) {
    meter(2);
    const id = identifier(field(input, i));
    if (ids.has(id)) throw new TypeError(`Repeated withdrawal ${id}`);
    ids.add(id);
  }
  return ids;
}

function accountScalar(budget: Budget, value: ExactRational) {
  const magnitude = value.numerator < 0n ? -value.numerator : value.numerator;
  const bits = Math.max(
    magnitude.toString(2).length,
    value.denominator.toString(2).length,
  );
  // Two divisions follow Euclid. At most two remainder steps halve
  // the smaller operand, so twice the bit length plus three suffices.
  requireAllowance(budget.arithmetic(bits, BigInt(bits), 2 * bits + 3));
}

function retainedRows(
  base: Model,
  insert: Model | undefined,
  retained: Set<Occurrence>,
  meter: Meter,
) {
  const occurrences: Occurrence[] = [];
  for (const source of new Set([base, insert])) {
    for (const item of source?.ledger.occurrences ?? []) {
      meter(1);
      if (retained.has(item)) occurrences.push(item);
    }
  }
  return occurrences;
}

function reconstruct(
  base: Model,
  revisionLabel: string,
  insert: Model | undefined,
  withdrawals: Set<string>,
  budget: Budget,
  meter: Meter,
) {
  const groups: { id: string; formula: InputFormula }[] = [];
  const retained = new Set<Occurrence>();
  const copy = new Map<Formula, InputFormula>();
  for (const group of base.ledger.groups) {
    meter(2);
    if (!withdrawals.delete(group.id))
      groups.push({
        id: group.id,
        formula: copyRoot(group.formula, copy, retained, meter),
      });
  }
  if (withdrawals.size !== 0) throw new TypeError("Unknown group withdrawal");
  for (const group of insert?.ledger.groups ?? []) {
    meter(2);
    groups.push({
      id: group.id,
      formula: copyRoot(group.formula, copy, retained, meter),
    });
  }
  for (const [node, result] of copy) {
    if ("children" in node && "children" in result)
      for (const child of node.children) result.children.push(copy.get(child)!);
  }
  const occurrences = retainedRows(base, insert, retained, meter);
  for (const { row } of occurrences) {
    meter(6 + 2 * row.coefficients.length);
    for (const coefficient of row.coefficients)
      accountScalar(budget, coefficient);
    accountScalar(budget, row.bound);
  }
  return createModel({ ...base, revisionLabel, groups, occurrences });
}

function requireBatch(base: Model, insert: Model) {
  requireModel(insert);
  if (insert.space !== base.space || insert.measurement !== base.measurement)
    throw new TypeError("Foreign insertion space or measurement");
}

/** Insertion comes from an issued F model used solely as a batch of groups. */
export function rebuildRevision(
  base: Model,
  revisionLabel: string,
  withdraw: readonly string[],
  insert: Model | undefined,
  budget: Budget,
): Control<Model> {
  requireModel(base);
  requireBudget(budget);
  if (insert !== undefined) requireBatch(base, insert);
  const leases: StorageLease[] = [];
  let retained = false;
  const meter = scratch(budget, leases);
  try {
    requireAllowance(budget.checkDimension(base.space.coordinates.length));
    meter(6);
    const model = reconstruct(
      base,
      revisionLabel,
      insert,
      withdrawalSet(withdraw, meter),
      budget,
      meter,
    );
    requireAllowance(budget.checkpoint());
    retained = true;
    return allowed(model);
  } catch (error) {
    if (typeof error === "object" && error !== null) {
      const status = stoppedEdits.get(error);
      if (status) return status;
    }
    throw error;
  } finally {
    // A caller may retain candidates and historical evidence until the
    // invocation ends. Keep their conservative capacity accounted for.
    if (!retained) for (const lease of leases) lease.release();
  }
}
