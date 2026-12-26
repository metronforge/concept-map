import { DslSyntaxError } from "../errors.js";
import type { TopDecl } from "./declarations.js";
import type { Reader } from "./reader.js";

function word(reader: Reader, value: string): boolean {
  return reader.peek().image === value && reader.peek(1).kind !== ":";
}

function option(
  reader: Reader,
  word_: string,
  read: () => string,
): string | undefined {
  reader.consider(word_);
  if (!word(reader, word_)) return undefined;
  reader.take("name");
  return read();
}

/** Without this check the option would look absent, not wrongly named. */
function rejectReservedOption(reader: Reader, value: string): void {
  if (word(reader, value)) reader.rejectReserved();
}

export function lookDecl(reader: Reader): TopDecl {
  const kw = reader.take("name");
  const entity = reader.name();
  rejectReservedOption(reader, "icon");
  const icon =
    reader.peek(1).kind === "name" && reader.peek(2).kind !== "string literal"
      ? option(reader, "icon", () => reader.name())
      : undefined;
  rejectReservedOption(reader, "shape");
  const shape =
    reader.peek(1).kind === "name"
      ? option(reader, "shape", () => reader.name())
      : undefined;
  const color = option(reader, "color", () => reader.string());
  const span = reader.span(kw);
  if (icon === undefined && shape === undefined && color === undefined)
    throw new DslSyntaxError("look needs an icon, shape or color", span, {
      code: "missing-part",
    });
  return {
    kind: "look",
    decl: {
      entity,
      ...(icon && { icon }),
      ...(shape && { shape }),
      ...(color !== undefined && { color }),
      span,
    },
  };
}

export function arrowDecl(reader: Reader): TopDecl {
  const kw = reader.take("name");
  const op = reader.name();
  const outcome = reader.accept("outcome") ? reader.name() : undefined;
  const label = reader.string();
  const line = option(reader, "line", () => reader.name());
  const color = option(reader, "color", () => reader.string());
  return {
    kind: "arrow",
    decl: {
      op,
      label,
      span: reader.span(kw),
      ...(outcome && { outcome }),
      ...(line && { line }),
      ...(color !== undefined && { color }),
    },
  };
}

export function iconDecl(reader: Reader): TopDecl {
  const kw = reader.take("name");
  const id = reader.name();
  const path = reader.string();
  return { kind: "icon", decl: { id, path, span: reader.span(kw) } };
}
