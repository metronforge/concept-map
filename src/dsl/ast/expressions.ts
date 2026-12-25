/** @beta @experimental */
export type Expr =
  | { readonly kind: "number"; readonly value: number; readonly text: string }
  | { readonly kind: "string"; readonly value: string; readonly text: string }
  | { readonly kind: "boolean"; readonly value: boolean; readonly text: string }
  | { readonly kind: "none"; readonly text: string }
  | { readonly kind: "name"; readonly name: string; readonly text: string }
  | {
      readonly kind: "member";
      readonly object: Expr;
      readonly property: string;
      readonly text: string;
    }
  | {
      readonly kind: "call";
      readonly callee: string;
      readonly args: readonly Expr[];
      readonly text: string;
    }
  | {
      readonly kind: "set";
      readonly items: readonly Expr[];
      readonly text: string;
    }
  | {
      readonly kind: "unary";
      readonly op: "not" | "-";
      readonly operand: Expr;
      readonly text: string;
    }
  | {
      readonly kind: "binary";
      readonly op: BinaryOp;
      readonly left: Expr;
      readonly right: Expr;
      readonly text: string;
    };

/** @beta @experimental */
export type BinaryOp =
  | "or"
  | "and"
  | "=="
  | "!="
  | "<"
  | "<="
  | ">"
  | ">="
  | "in"
  | "+"
  | "-"
  | "*"
  | "/";
