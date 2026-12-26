import type { Assignment, Span } from "../ast.js";
import { expression } from "./expressions.js";
import type { Reader } from "./reader.js";

export function assignment(reader: Reader, separator: ":=" | "="): Assignment {
  const target = path(reader);
  reader.take(separator);
  return {
    target: target.names,
    value: expression(reader).expr,
    span: target.span,
  };
}

export function path(reader: Reader): { names: string[]; span: Span } {
  const previous = reader.peek(-1);
  const first = reader.take("name");
  const names = [first.image];
  while (reader.accept(".")) names.push(reader.name());
  // A leading effect keyword belongs to this assignment, with diagnostics at the path.
  return {
    names,
    span: reader.span(
      first,
      undefined,
      previous.kind === "effect" ? previous : first,
    ),
  };
}
