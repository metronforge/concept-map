import type { Expr } from "../ast.js";
import { Scope, type Env } from "./scope.js";
import {
  BOOLEAN,
  NUMBER,
  UNKNOWN,
  canEqual,
  unitOf,
  type Item,
  type Known,
} from "./types.js";
import {
  commonUnit,
  describeUnit,
  dividedUnit,
  multipliedUnit,
  UNIT_MISMATCH,
} from "./units.js";

type Binary = Extract<Expr, { kind: "binary" }>;

export abstract class Operators extends Scope {
  protected abstract infer(e: Expr, env: Env): Known;

  protected condition(e: Expr, env: Env): Known {
    const found = this.infer(e, env);
    if (found.kind !== "unknown" && found.kind !== "boolean")
      this.fail(`${e.text} is not true or false`, e);
    return BOOLEAN;
  }

  protected number(e: Expr, env: Env): Known {
    return this.requireNumber(e, this.infer(e, env));
  }

  private requireNumber(e: Expr, found: Known): Known {
    if (found.kind !== "unknown" && found.kind !== "number")
      this.fail(`${e.text} is not a number`, e);
    return found.kind === "number" ? found : NUMBER;
  }

  /** Carry the expression that supplied the known unit into later comparisons. */
  private sameUnit(left: Item, right: Item, at: Expr): Item {
    const a = unitOf(left.type);
    const b = unitOf(right.type);
    const shared = commonUnit(a, b);
    if (shared === UNIT_MISMATCH)
      this.fail(
        `${left.text} is ${describeUnit(a!)}, but ${right.text} is ${describeUnit(b!)}`,
        at,
        "unit-mismatch",
      );
    return a === undefined ? right : left;
  }

  protected setItems(e: Extract<Expr, { kind: "set" }>, env: Env): Item[] {
    return this.commonItems(e.items, e, env, (item) => this.infer(item, env))
      .items;
  }

  protected minMax(e: Extract<Expr, { kind: "call" }>, env: Env): Known {
    return (
      this.commonItems(e.args, e, env, (arg) => this.number(arg, env)).first
        ?.type ?? NUMBER
    );
  }

  private commonItems(
    expressions: readonly Expr[],
    at: Expr,
    env: Env,
    infer: (item: Expr, env: Env) => Known,
  ) {
    let first: Item | undefined;
    const items = expressions.map((item) => {
      const current = { type: infer(item, env), text: item.text };
      if (current.type.kind === "number")
        first = first ? this.sameUnit(first, current, at) : current;
      return current;
    });
    return { first, items };
  }

  protected binary(e: Binary, env: Env): Known {
    switch (e.op) {
      case "and":
      case "or":
        this.condition(e.left, env);
        return this.condition(e.right, env);
      case "==":
      case "!=":
        return this.equality(e, env);
      case "in":
        return this.membership(e, env);
      case "+":
      case "-":
        return this.sum(e, env);
      default:
        return this.numeric(e, env);
    }
  }

  private numeric(e: Binary, env: Env): Known {
    const left = this.number(e.left, env);
    const right = this.number(e.right, env);
    const a = unitOf(left);
    const b = unitOf(right);
    if (e.op === "*") return { kind: "number", unit: multipliedUnit(a, b) };
    if (e.op === "/") return { kind: "number", unit: dividedUnit(a, b) };
    this.sameUnit(
      { type: left, text: e.left.text },
      { type: right, text: e.right.text },
      e,
    );
    return BOOLEAN;
  }

  private equality(e: Binary, env: Env): Known {
    const left = this.infer(e.left, env);
    const right = this.infer(e.right, env);
    if (!canEqual(left, right))
      this.fail(`${e.left.text} can never equal ${e.right.text}`, e);
    this.sameUnit(
      { type: left, text: e.left.text },
      { type: right, text: e.right.text },
      e,
    );
    return BOOLEAN;
  }

  private membership(e: Binary, env: Env): Known {
    const left = this.infer(e.left, env);
    const right = this.infer(e.right, env);
    if (right.kind === "unknown") return BOOLEAN;
    if (right.kind !== "set")
      this.fail(`${e.right.text} is not a set`, e.right);
    if (
      right.items.length > 0 &&
      !right.items.some(({ type }) => canEqual(left, type))
    )
      this.fail(`${e.left.text} can never be in ${e.right.text}`, e);
    for (const item of right.items)
      this.sameUnit({ type: left, text: e.left.text }, item, e);
    return BOOLEAN;
  }

  /** Addition and subtraction also add an element to a set and take it out. */
  private sum(e: Binary, env: Env): Known {
    const left = this.infer(e.left, env);
    if (left.kind === "set") {
      const item = { type: this.infer(e.right, env), text: e.right.text };
      for (const existing of left.items) this.sameUnit(existing, item, e);
      if (e.op === "-" || item.type.kind === "none") return left;
      return { kind: "set", items: [...left.items, item] };
    }
    if (left.kind === "unknown") {
      this.infer(e.right, env);
      return UNKNOWN;
    }
    const l = this.requireNumber(e.left, left);
    const r = this.number(e.right, env);
    return this.sameUnit(
      { type: l, text: e.left.text },
      { type: r, text: e.right.text },
      e,
    ).type;
  }
}
