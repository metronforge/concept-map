import type { DefineDecl, Expr, Param, TypeRef } from "../ast.js";
import { suggest } from "../suggestions.js";
import { Scope, type Env } from "./scope.js";
import { BOOLEAN, canEqual, NUMBER, UNKNOWN, type Known } from "./types.js";

type Of<K extends Expr["kind"]> = Extract<Expr, { kind: K }>;

/** Finds the type of an expression and reports what can never be evaluated. */
export class Expressions extends Scope {
  private readonly results = new Map<string, Known>();

  protected infer(e: Expr, env: Env): Known {
    switch (e.kind) {
      case "string":
        return { kind: "text" };
      case "number":
      case "boolean":
      case "none":
        return { kind: e.kind };
      case "set":
        return {
          kind: "set",
          items: e.items.map((item) => ({
            type: this.infer(item, env),
            text: item.text,
          })),
        };
      case "name":
        return this.nameType(e.name, env, e);
      case "member":
        return this.member(e, env);
      case "call":
        return this.call(e, env);
      case "unary":
        return e.op === "not"
          ? this.condition(e.operand, env)
          : this.number(e.operand, env);
      case "binary":
        return this.binary(e, env);
    }
  }

  protected condition(e: Expr, env: Env): Known {
    return this.expect(e, this.infer(e, env), BOOLEAN, "true or false");
  }

  private number(e: Expr, env: Env): Known {
    return this.expect(e, this.infer(e, env), NUMBER, "a number");
  }

  private expect(e: Expr, found: Known, wanted: Known, what: string): Known {
    if (found.kind !== "unknown" && found.kind !== wanted.kind)
      this.fail(`${e.text} is not ${what}`, e);
    return wanted;
  }

  private member(e: Of<"member">, env: Env): Known {
    const owner = this.infer(e.object, env);
    if (owner.kind === "unknown") return UNKNOWN;
    if (owner.kind !== "entity")
      this.fail(`${e.object.text} is not an entity`, e.object);
    return this.declared(this.propertyType(owner.name, e.property, e));
  }

  private binary(e: Of<"binary">, env: Env): Known {
    switch (e.op) {
      case "and":
      case "or":
        this.condition(e.left, env);
        return this.condition(e.right, env);
      case "==":
      case "!=":
        if (!canEqual(this.infer(e.left, env), this.infer(e.right, env)))
          this.fail(`${e.left.text} can never equal ${e.right.text}`, e);
        return BOOLEAN;
      case "in":
        return this.membership(e, env);
      case "+":
      case "-":
        return this.sum(e, env);
      case "*":
      case "/":
        this.number(e.left, env);
        return this.number(e.right, env);
      default:
        this.number(e.left, env);
        this.number(e.right, env);
        return BOOLEAN;
    }
  }

  private membership(e: Of<"binary">, env: Env): Known {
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
    return BOOLEAN;
  }

  /** `+` and `-` add numbers, or put an element into a set and take it out. */
  private sum(e: Of<"binary">, env: Env): Known {
    const left = this.infer(e.left, env);
    if (left.kind === "set") {
      const type = this.infer(e.right, env);
      if (e.op === "-" || type.kind === "none") return left;
      return {
        kind: "set",
        items: [...left.items, { type, text: e.right.text }],
      };
    }
    if (left.kind === "unknown") {
      this.infer(e.right, env);
      return UNKNOWN;
    }
    this.expect(e.left, left, NUMBER, "a number");
    return this.number(e.right, env);
  }

  private call(e: Of<"call">, env: Env): Known {
    if (e.callee === "max" || e.callee === "min") {
      if (e.args.length === 0)
        this.fail(`${e.text} needs at least one argument`, e, "invalid-arity");
      for (const arg of e.args) this.number(arg, env);
      return NUMBER;
    }
    const def = this.program.defines.find(({ name }) => name === e.callee);
    if (!def)
      return this.fail(
        `unknown function "${e.callee}"`,
        e,
        "unknown-function",
        suggest(e.callee, [
          "min",
          "max",
          ...this.program.defines.map(({ name }) => name),
        ]),
      );
    if (e.args.length !== def.params.length)
      this.fail(
        `${def.name} takes ${def.params.length} argument(s), got ${e.args.length}`,
        e,
        "invalid-arity",
      );
    this.arguments(def.params, e.args, def.name, env);
    return this.result(def);
  }

  protected arguments(
    params: readonly Param[],
    args: readonly Expr[],
    owner: string,
    env: Env,
  ): void {
    params.forEach(({ name, type }, i) =>
      this.assignable(args[i]!, type, `argument "${name}" of ${owner}`, env),
    );
  }

  protected bind(params: readonly Param[]): Env {
    return new Map(params.map(({ name, type }) => [name, this.declared(type)]));
  }

  /** A definition that calls itself has no known result inside its own body. */
  protected result(def: DefineDecl): Known {
    const known = this.results.get(def.name);
    if (known) return known;
    this.results.set(def.name, UNKNOWN);
    const { owner } = this;
    this.owner = { span: def.span };
    const type = this.infer(def.body, this.bind(def.params));
    this.owner = owner;
    this.results.set(def.name, type);
    return type;
  }

  protected assignable(e: Expr, type: TypeRef, what: string, env: Env): void {
    const problem = this.mismatch(this.infer(e, env), type, what, e.text);
    if (problem) this.fail(problem, e);
  }
}
