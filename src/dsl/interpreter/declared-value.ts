import type { ValueDef } from "../ast.js";
import { Fault, isEnum, show, type Val } from "./values.js";

export function conformValue(value: Val, def: ValueDef, what: string): void {
  switch (def.kind) {
    case "enum":
      if (!isEnum(value) || !def.members.includes(value.enum)) {
        throw new Fault(
          `${what} must be one of ${def.members.join(" | ")}, got ${show(value)}`,
        );
      }
      return;
    case "number":
      if (typeof value !== "number")
        throw new Fault(`${what} must be a number, got ${show(value)}`);
      if (
        (def.min !== undefined && value < def.min) ||
        (def.max !== undefined && value > def.max)
      ) {
        throw new Fault(`${what} = ${value} is outside ${def.min}..${def.max}`);
      }
      return;
    case "boolean":
      if (typeof value !== "boolean")
        throw new Fault(`${what} must be true or false, got ${show(value)}`);
      return;
    case "text":
      if (typeof value !== "string")
        throw new Fault(`${what} must be text, got ${show(value)}`);
      return;
  }
}
