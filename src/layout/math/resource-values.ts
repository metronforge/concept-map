import { field, record } from "./input.js";

export const resourceKeys = Object.freeze([
  "work",
  "arithmetic",
  "booleanNodes",
  "branchVisits",
  "retries",
  "proofSteps",
  "admissionSteps",
  "allocatedSlots",
] as const);

export type Counter = (typeof resourceKeys)[number];
export type Counters = Readonly<Record<Counter, number>>;
export type Charges = Partial<Counters>;
export type Resource = Counter | "storage" | "dimension" | "bits";

export type Control<T> =
  | Readonly<{ kind: "allowed"; value: T }>
  | Readonly<{ kind: "exhausted"; resource: Resource }>
  | Readonly<{ kind: "cancelled" | "closed" }>;

export function allowed<T>(value: T): Control<T> {
  return { kind: "allowed", value };
}

export function exhausted<T>(resource: Resource): Control<T> {
  return { kind: "exhausted", resource };
}

export function quantity(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw new RangeError(
      "Expected a nonnegative safe integer resource quantity",
    );
  return value === 0 ? 0 : value;
}

export function zeroCounters(): Record<Counter, number> {
  return {
    work: 0,
    arithmetic: 0,
    booleanNodes: 0,
    branchVisits: 0,
    retries: 0,
    proofSteps: 0,
    admissionSteps: 0,
    allocatedSlots: 0,
  };
}

/** Missing dimensions mean zero, never unlimited. Own the captured quantities. */
export function counters(input: unknown): Record<Counter, number> {
  const value = record(input);
  const result = zeroCounters();
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string" || !Object.hasOwn(result, key))
      throw new TypeError("Unknown resource counter");
    result[key as Counter] = quantity(field(value, key));
  }
  return result;
}

export interface Allocation {
  readonly counters: Charges;
  readonly storage: number;
}

export interface Limits extends Allocation {
  readonly maxDimension: number;
  readonly maxBits: number;
}

export function readAllocation(input: unknown) {
  const value = record(input);
  return {
    counters: Object.freeze(counters(field(value, "counters"))),
    storage: quantity(field(value, "storage")),
  };
}

export function readLimits(input: unknown) {
  const value = record(input);
  return Object.freeze({
    ...readAllocation(value),
    maxDimension: quantity(field(value, "maxDimension")),
    maxBits: quantity(field(value, "maxBits")),
  });
}

/** Conservative bounds for established absolute bit lengths; use bigint for
 * the bound itself so a large sum never wraps or loses integer precision. */
export function sumBitBound(a: number, b: number): bigint {
  return BigInt(Math.max(quantity(a), quantity(b))) + 1n;
}

export function productBitBound(a: number, b: number): bigint {
  return BigInt(quantity(a)) + BigInt(quantity(b));
}
