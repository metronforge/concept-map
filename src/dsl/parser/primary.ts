import type { Expr } from "../ast.js";
import { Reader, type Node } from "./reader.js";
import { unquote, type Token } from "./tokens.js";

type Expression = (reader: Reader) => Node;

export function unary(reader: Reader, expression: Expression): Node {
  const minus = reader.accept("-");
  if (!minus) return postfix(reader, expression);
  const operand = unary(reader, expression);
  return reader.node(
    (text) => ({ kind: "unary", op: "-", operand: operand.expr, text }),
    minus.startOffset,
  );
}

function postfix(reader: Reader, expression: Expression): Node {
  let base = primary(reader, expression);
  while (reader.accept(".")) {
    const property = reader.take("name");
    const object = base.expr;
    base = reader.node(
      (text) => ({ kind: "member", object, property: property.image, text }),
      base.start,
    );
  }
  return base;
}

function primary(reader: Reader, expression: Expression): Node {
  if (reader.at("{")) return setLiteral(reader, expression);
  if (reader.accept("(")) {
    const inner = expression(reader);
    reader.take(")");
    return inner;
  }
  if (reader.at("name")) return nameOrCall(reader, expression);
  const token = reader.take(
    "number literal",
    "string literal",
    "true",
    "false",
    "none",
  );
  return reader.node((text) => literal(token, text), token.startOffset);
}

function literal(token: Token, text: string): Expr {
  if (token.kind === "number literal")
    return { kind: "number", value: Number(token.image), text };
  if (token.kind === "string literal")
    return { kind: "string", value: unquote(token.image), text };
  if (token.kind === "none") return { kind: "none", text };
  return { kind: "boolean", value: token.kind === "true", text };
}

function setLiteral(reader: Reader, expression: Expression): Node {
  reader.rejectComposite("=");
  const open = reader.take("{");
  const items = reader.at("}")
    ? []
    : reader.commaList(() => expression(reader).expr);
  reader.take("}");
  return reader.node(
    (text) => ({ kind: "set", items, text }),
    open.startOffset,
  );
}

function nameOrCall(reader: Reader, expression: Expression): Node {
  const name = reader.take("name");
  if (!reader.accept("("))
    return reader.node(
      (text) => ({ kind: "name", name: name.image, text }),
      name.startOffset,
    );
  const args = argumentsUntilClose(reader, expression);
  reader.take(")");
  return reader.node(
    (text) => ({ kind: "call", callee: name.image, args, text }),
    name.startOffset,
  );
}

export function argumentsUntilClose(
  reader: Reader,
  expression: Expression,
): Expr[] {
  return reader.at(")") ? [] : reader.commaList(() => expression(reader).expr);
}
