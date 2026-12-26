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

type Binary = Extract<Expr, { kind: "binary" }>;
type Write = (expr: Expr) => string;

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

function level(expr: Expr): number {
  if (expr.kind === "binary") return precedence[expr.op];
  if (expr.kind === "unary") return expr.op === "not" ? 3 : 7;
  return 9;
}

function group(expr: Expr, text: string, minimum: number): string {
  return level(expr) < minimum ? `(${text})` : text;
}

export function args(
  values: readonly Expr[],
  write: Write = expression,
): string {
  return values.map((value) => write(value)).join(", ");
}

export function expression(expr: Expr): string {
  return compose(expr, expression);
}

/** The text of an expression, from the texts of its direct parts. */
export function compose(expr: Expr, write: Write): string {
  const part = (inner: Expr, minimum: number) =>
    group(inner, write(inner), minimum);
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
      return `${part(expr.object, 8)}.${expr.property}`;
    case "call":
      return `${expr.callee}(${args(expr.args, write)})`;
    case "set":
      return expr.items.length ? `{ ${args(expr.items, write)} }` : "{}";
    case "unary":
      return (
        (expr.op === "not" ? "not " : "-") + part(expr.operand, level(expr))
      );
    case "binary": {
      // Comparisons cannot chain. The other binary operators associate left.
      const own = level(expr);
      const left = part(expr.left, own === comparison ? own + 1 : own);
      return `${left} ${expr.op} ${part(expr.right, own + 1)}`;
    }
  }
}

/** A part of a condition that can stand on a line of its own. */
export interface Clause {
  readonly text: string;
  /** The expression whose `and` or `or` starts this clause. */
  readonly joins?: Binary;
}

/** Split a condition before each `and` and `or` outside parentheses. */
export function clauses(expr: Expr, minimum = 0): Clause[] {
  const found: Clause[] = [];
  while (
    expr.kind === "binary" &&
    level(expr) < comparison &&
    level(expr) >= minimum
  ) {
    minimum = level(expr);
    const [first, ...rest] = clauses(expr.right, minimum + 1);
    found.unshift({ text: `${expr.op} ${first!.text}`, joins: expr }, ...rest);
    expr = expr.left;
  }
  return [{ text: group(expr, expression(expr), minimum) }, ...found];
}

/** Put text around a header or a condition, without a line break. */
export function around(
  before: string,
  parts: readonly Clause[],
  after = "",
): Clause[] {
  return parts.map(({ text, joins }, i) => ({
    text: (i ? "" : before) + text + (i === parts.length - 1 ? after : ""),
    joins,
  }));
}

// A newline in an end block cannot distinguish a new condition from
// subtraction or a call. Group adjacent expressions at those boundaries.
export function conditions(values: readonly Expr[]): Clause[][] {
  const found = values.map((value) => clauses(value));
  for (let i = found.length - 1; i >= 0; i--) {
    const parts = found[i]!;
    if (
      (i > 0 && parts[0]!.text.startsWith("-")) ||
      (found[i + 1]?.[0]!.text.startsWith("(") &&
        /\w$/.test(parts.at(-1)!.text))
    )
      found[i] = around("(", parts, ")");
  }
  return found;
}
