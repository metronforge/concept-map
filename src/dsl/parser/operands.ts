import type { Assignment, ShowPath } from "../ast.js";
import { expression } from "./expressions.js";
import type { Reader } from "./reader.js";

export function assignment(reader: Reader, separator: ":=" | "="): Assignment {
  const previous = reader.peek(-1);
  const first = reader.peek();
  const target = path(reader);
  reader.take(separator);
  return {
    target: target.names,
    value: expression(reader).expr,
    // A leading effect keyword belongs to this assignment, with diagnostics at the path.
    span: reader.span(
      first,
      undefined,
      previous.kind === "effect" ? previous : first,
    ),
  };
}

export function path(reader: Reader): ShowPath & { names: string[] } {
  const first = reader.take("name");
  const names = [first.image];
  while (reader.accept(".")) names.push(reader.name());
  return { names, span: reader.place(first) };
}
