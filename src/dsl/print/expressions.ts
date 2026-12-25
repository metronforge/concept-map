import type { BinaryOp, Expr } from "../ast.js";

export function quote(value: string): string {
  return `"${value.replace(/["\\]/g, "\\$&")}"`;
}

// NUM has no exponent notation. Expand the shortest round-trippable decimal.
export function decimal(value: number): string {
  const [base, exponent] = String(value).split("e");
  if (!exponent) return String(value);
  const digits = base!.replace(".", "");
  const point = 1 + Number(exponent);
  if (point <= 0) return "0." + "0".repeat(-point) + digits;
  if (point >= digits.length) return digits.padEnd(point, "0");
  return digits.slice(0, point) + "." + digits.slice(point);
}

const comparison = 4;
const precedence: Record<BinaryOp, number> = {
  or: 1,
  and: 2,
  "==": comparison,
  "!=": comparison,
  "<": comparison,
  "<=": comparison,
  ">": comparison,
  ">=": comparison,
  in: comparison,
  "+": 5,
  "-": 5,
  "*": 6,
  "/": 6,
};

export function args(values: readonly Expr[]): string {
  return values.map((value) => expression(value)).join(", ");
}

export function expression(expr: Expr, minimum = 0): string {
  switch (expr.kind) {
    case "number":
      return decimal(expr.value);
    case "string":
      return quote(expr.value);
    case "boolean":
      return String(expr.value);
    case "none":
      return "none";
    case "name":
      return expr.name;
    case "member":
      return `${expression(expr.object, 8)}.${expr.property}`;
    case "call":
      return `${expr.callee}(${args(expr.args)})`;
    case "set":
      return expr.items.length ? `{ ${args(expr.items)} }` : "{}";
    case "unary": {
      const level = expr.op === "not" ? 3 : 7;
      const text =
        (expr.op === "not" ? "not " : "-") + expression(expr.operand, level);
      return level < minimum ? `(${text})` : text;
    }
    case "binary": {
      // Comparisons cannot chain. The other binary operators associate left.
      const level = precedence[expr.op];
      const left = expression(
        expr.left,
        level === comparison ? level + 1 : level,
      );
      const right = expression(expr.right, level + 1);
      const text = `${left} ${expr.op} ${right}`;
      return level < minimum ? `(${text})` : text;
    }
  }
}

// A newline in an end block cannot distinguish a new condition from
// subtraction or a call. Group adjacent expressions at those boundaries.
export function conditions(values: readonly Expr[]): string[] {
  const lines = values.map((value) => expression(value));
  for (let i = lines.length - 1; i >= 0; i--) {
    const text = lines[i]!;
    if (
      (i > 0 && text.startsWith("-")) ||
      (lines[i + 1]?.startsWith("(") && /\w$/.test(text))
    ) {
      lines[i] = `(${text})`;
    }
  }
  return lines;
}
