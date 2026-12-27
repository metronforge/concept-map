import type { ErrorCode } from "../error-codes.js";
import type { ShowPath, Span, TypeRef } from "../ast.js";

/** Values as they appear in traces: plain JSON.
 * @beta
 * @experimental
 */
export type Val =
  | null
  | number
  | boolean
  | string
  | { readonly enum: string }
  | { readonly ref: string }
  | { readonly set: readonly Val[] };

/** @beta @experimental */
export type State = Record<string, Record<string, Val>>;

/** Traces omit implicit values until a property is assigned. */
export function implicitValue(type: TypeRef): Val | undefined {
  if (type.kind === "set") return { set: [] };
  if (type.kind === "named" && type.optional) return null;
  return undefined;
}

/** @beta @experimental */
export interface Change {
  readonly entity: string;
  readonly property: string;
  readonly from: Val | undefined;
  readonly to: Val;
}

/** @beta @experimental */
export interface StepTrace {
  readonly index: number;
  readonly label: string;
  readonly lane?: string;
  readonly op: string;
  readonly args: readonly Val[];
  readonly by?: string;
  readonly outcome?: string;
  readonly refused?: string;
  readonly details?: string;
  readonly actual?: string;
  readonly note?: string;
  readonly changes: readonly Change[];
  readonly state: State;
}

/** @beta @experimental */
export interface Trace {
  readonly scenario: string;
  readonly view?: string;
  readonly viewOf?: readonly string[];
  readonly show?: readonly ShowPath[];
  readonly start: State;
  readonly steps: readonly StepTrace[];
  /** Label of the end state reached; undefined when the scenario declares none. */
  readonly end?: string;
}

export type Env = ReadonlyMap<string, Val>;

export const isEnum = (v: Val): v is { enum: string } =>
  typeof v === "object" && v !== null && "enum" in v;
export const isRef = (v: Val): v is { ref: string } =>
  typeof v === "object" && v !== null && "ref" in v;
export const isSet = (v: Val): v is { set: readonly Val[] } =>
  typeof v === "object" && v !== null && "set" in v;

export function show(v: Val | undefined): string {
  if (v === undefined) return "unset";
  if (v === null) return "none";
  if (isEnum(v)) return v.enum;
  if (isRef(v)) return v.ref;
  if (isSet(v)) return `{ ${v.set.map(show).join(", ")} }`;
  return JSON.stringify(v);
}

export function equal(a: Val, b: Val): boolean {
  if (a === b) return true;
  if (a === null || b === null) return false;
  if (isEnum(a) && isEnum(b)) return a.enum === b.enum;
  if (isRef(a) && isRef(b)) return a.ref === b.ref;
  if (isSet(a) && isSet(b)) {
    return (
      a.set.length === b.set.length &&
      a.set.every((x) => b.set.some((y) => equal(x, y)))
    );
  }
  return false;
}

/** Thrown inside evaluation; turned into DslScenarioError with step context. */
export class Fault extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly fix?: string,
    readonly span?: Span,
  ) {
    super(message);
  }
}
