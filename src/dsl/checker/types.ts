import type { TypeRef } from "../ast.js";
import { describeUnit, type Unit } from "./units.js";

/** What is known about a value before the run. `unknown` is never an error. */
export type Known =
  | { readonly kind: "unknown" | "boolean" | "text" | "none" }
  | { readonly kind: "number"; readonly unit?: Unit }
  | { readonly kind: "enum"; readonly members: readonly string[] }
  | { readonly kind: "entity"; readonly name: string }
  | { readonly kind: "set"; readonly items: readonly Item[] };

export interface Item {
  readonly type: Known;
  readonly text: string;
}

export const UNKNOWN: Known = { kind: "unknown" };
export const NUMBER: Known = { kind: "number" };
export const BOOLEAN: Known = { kind: "boolean" };

/** Whether two expressions can have the same value. Any value may be none. */
export function canEqual(a: Known, b: Known): boolean {
  if ([a.kind, b.kind].some((kind) => kind === "unknown" || kind === "none"))
    return true;
  if (a.kind === "enum" && b.kind === "enum")
    return a.members.some((member) => b.members.includes(member));
  if (a.kind === "entity" && b.kind === "entity") return a.name === b.name;
  return a.kind === b.kind;
}

/** The declared type in the words of an error message. */
export function describe(wanted: Known, type: TypeRef): string {
  if (type.kind === "set") return `a set of ${type.of}`;
  if (wanted.kind === "enum") return `one of ${wanted.members.join(" | ")}`;
  if (wanted.kind === "entity") return `a ${wanted.name}`;
  if (wanted.kind === "number") return "a number";
  return wanted.kind === "text" ? "text" : "true or false";
}

export function unitOf(type: Known): Unit {
  return type.kind === "number" ? type.unit : undefined;
}

export function targetUnitMismatch(
  target: Known,
  source: Known,
  what: string,
  text: string,
): string | undefined {
  if (target.kind === "set" && source.kind === "set") {
    return source.items
      .map((item) =>
        targetUnitMismatch(
          target.items[0]!.type,
          item.type,
          `an element of ${what}`,
          item.text,
        ),
      )
      .find((message) => message !== undefined);
  }
  const expected = unitOf(target);
  const actual = unitOf(source);
  if (expected !== undefined && actual !== undefined && expected !== actual)
    return `${what} must be ${describeUnit(expected)}, got ${text} ${describeUnit(actual)}`;
}
