import type { DefineDecl, Expr, Param, TypeRef } from "../ast.js";
import { suggest } from "../suggestions.js";
import { Operators } from "./operators.js";
import type { Env } from "./scope.js";
import { targetUnitMismatch, UNKNOWN, type Known } from "./types.js";

type Of<K extends Expr["kind"]> = Extract<Expr, { kind: K }>;

/** Finds the type of an expression and reports what can never be evaluated. */
export class Expressions extends Operators {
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
        return { kind: "set", items: this.setItems(e, env) };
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

  private member(e: Of<"member">, env: Env): Known {
    const owner = this.infer(e.object, env);
    if (owner.kind === "unknown") return UNKNOWN;
    if (owner.kind !== "entity")
      this.fail(`${e.object.text} is not an entity`, e.object);
    return this.declared(this.propertyType(owner.name, e.property, e));
  }

  private call(e: Of<"call">, env: Env): Known {
    if (e.callee === "max" || e.callee === "min") {
      if (e.args.length === 0)
        this.fail(`${e.text} needs at least one argument`, e, "invalid-arity");
      return this.minMax(e, env);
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
    const found = this.infer(e, env);
    const problem = this.mismatch(found, type, what, e.text);
    if (problem) this.fail(problem, e);
    const unit = targetUnitMismatch(this.declared(type), found, what, e.text);
    if (unit) this.fail(unit, e, "unit-mismatch");
  }
}
