import type { ValueDef } from "../ast.js";
import { Fault, isEnum, show, type Val } from "./values.js";

export function conformValue(value: Val, def: ValueDef, what: string): void {
  switch (def.kind) {
    case "enum":
      if (!isEnum(value) || !def.members.includes(value.enum)) {
        throw invalidType(value, what, `one of ${def.members.join(" | ")}`);
      }
      return;
    case "number":
      if (typeof value !== "number") throw invalidType(value, what, `a number`);
      if (
        (def.min !== undefined && value < def.min) ||
        (def.max !== undefined && value > def.max)
      ) {
        throw new Fault(
          "invalid-value",
          `${what} = ${value} is outside ${def.min}..${def.max}`,
        );
      }
      return;
    case "boolean":
      if (typeof value !== "boolean")
        throw invalidType(value, what, `true or false`);
      return;
    case "text":
      if (typeof value !== "string") throw invalidType(value, what, `text`);
      return;
  }
}

export function invalidType(value: Val, what: string, type: string): Fault {
  return new Fault(
    "invalid-type",
    `${what} must be ${type}, got ${show(value)}`,
  );
}
