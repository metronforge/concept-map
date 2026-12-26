import type { BinaryOp } from "../ast.js";
import { Reader, type Node } from "./reader.js";
import { unary } from "./primary.js";

export function expression(reader: Reader): Node {
  return infix(reader, ["or"], andExpression);
}

function andExpression(reader: Reader): Node {
  return infix(reader, ["and"], notExpression);
}

function notExpression(reader: Reader): Node {
  const token = reader.accept("not");
  if (!token) return comparison(reader);
  const operand = notExpression(reader);
  return reader.node(
    (text) => ({ kind: "unary", op: "not", operand: operand.expr, text }),
    token.startOffset,
    operand.end,
  );
}

function comparison(reader: Reader): Node {
  const left = additive(reader);
  const operators = ["==", "!=", "<=", ">=", "<", ">", "in"];
  if (!reader.at(...operators)) return left;
  const operator = reader.take(...operators);
  return binary(reader, operator.image as BinaryOp, left, additive(reader));
}

function additive(reader: Reader): Node {
  return infix(reader, ["+", "-"], multiplicative);
}

function multiplicative(reader: Reader): Node {
  return infix(reader, ["*", "/"], (cursor) => unary(cursor, expression));
}

function infix(
  reader: Reader,
  operators: string[],
  operand: (reader: Reader) => Node,
): Node {
  let left = operand(reader);
  while (reader.at(...operators)) {
    const operator = reader.take(...operators);
    left = binary(reader, operator.image as BinaryOp, left, operand(reader));
  }
  return left;
}

function binary(reader: Reader, op: BinaryOp, left: Node, right: Node): Node {
  return reader.node(
    (text) => ({
      kind: "binary",
      op,
      left: left.expr,
      right: right.expr,
      text,
    }),
    left.start,
    right.end,
  );
}
