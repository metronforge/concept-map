import type { Expr } from "../ast.js";
import { TypedState } from "./types.js";
import { equal, Fault, isRef, isSet, type Env, type Val } from "./values.js";

const DEFINITION_DEPTH = 64;

export class Machine extends TypedState {
  private definitionDepth = 0;

  evaluate(e: Expr, env: Env): Val {
    switch (e.kind) {
      case "number":
      case "string":
      case "boolean":
        return e.value;
      case "none":
        return null;
      case "set":
        return { set: e.items.map((i) => this.evaluate(i, env)) };
      case "name": {
        const bound = env.get(e.name);
        if (bound !== undefined) return bound;
        if (this.instanceTypes.has(e.name)) return { ref: e.name };
        if (this.enumMembers.has(e.name)) return { enum: e.name };
        throw new Fault("unknown-name", `unknown name "${e.name}"`);
      }
      case "member":
        return this.member(e, env);
      case "call":
        return this.call(
          e.callee,
          e.args.map((a) => this.evaluate(a, env)),
          e.text,
        );
      case "unary": {
        const v = this.evaluate(e.operand, env);
        if (e.op === "not") return !this.truth(v, e.operand.text);
        if (typeof v !== "number")
          throw new Fault("invalid-type", `${e.operand.text} is not a number`);
        return -v;
      }
      case "binary":
        return this.binary(e, env);
    }
  }

  private member(e: Extract<Expr, { kind: "member" }>, env: Env): Val {
    const object = this.evaluate(e.object, env);
    if (object === null)
      throw new Fault(
        "unset-value",
        `${e.object.text} is none, so ${e.text} has no value`,
      );
    if (!isRef(object))
      throw new Fault("invalid-type", `${e.object.text} is not an entity`);
    return this.read(object.ref, e.property);
  }

  test(condition: Expr, env: Env): boolean {
    return this.truth(this.evaluate(condition, env), condition.text);
  }

  private truth(v: Val, text: string): boolean {
    if (typeof v !== "boolean")
      throw new Fault("invalid-type", `${text} is not true or false`);
    return v;
  }

  private binary(e: Extract<Expr, { kind: "binary" }>, env: Env): Val {
    if (e.op === "and") {
      return this.test(e.left, env) && this.test(e.right, env);
    }
    if (e.op === "or") {
      return this.test(e.left, env) || this.test(e.right, env);
    }
    const l = this.evaluate(e.left, env);
    const r = this.evaluate(e.right, env);
    switch (e.op) {
      case "==":
        return equal(l, r);
      case "!=":
        return !equal(l, r);
      case "in":
        return this.membership(l, r, e.right.text);
      case "+":
        if (isSet(l))
          return r === null || l.set.some((x) => equal(x, r))
            ? l
            : { set: [...l.set, r] };
        return this.number(l, e.left.text) + this.number(r, e.right.text);
      case "-":
        if (isSet(l)) return { set: l.set.filter((x) => !equal(x, r)) };
        return this.number(l, e.left.text) - this.number(r, e.right.text);
      case "*":
        return this.number(l, e.left.text) * this.number(r, e.right.text);
      case "/":
        return this.number(l, e.left.text) / this.number(r, e.right.text);
      case "<":
        return this.number(l, e.left.text) < this.number(r, e.right.text);
      case "<=":
        return this.number(l, e.left.text) <= this.number(r, e.right.text);
      case ">":
        return this.number(l, e.left.text) > this.number(r, e.right.text);
      case ">=":
        return this.number(l, e.left.text) >= this.number(r, e.right.text);
    }
  }

  private membership(value: Val, set: Val, text: string): boolean {
    if (!isSet(set)) throw new Fault("invalid-type", `${text} is not a set`);
    return set.set.some((item) => equal(item, value));
  }

  private number(v: Val, text: string): number {
    if (typeof v !== "number")
      throw new Fault("invalid-type", `${text} is not a number`);
    return v;
  }

  private call(name: string, args: Val[], text: string): Val {
    if (name === "max" || name === "min") {
      const nums = args.map((a) => this.number(a, text));
      if (nums.length === 0)
        throw new Fault("invalid-arity", `${text} needs at least one argument`);
      return name === "max" ? Math.max(...nums) : Math.min(...nums);
    }
    const def = this.program.defines.find((d) => d.name === name);
    if (!def) throw new Fault("unknown-function", `unknown function "${name}"`);
    if (args.length !== def.params.length) {
      throw new Fault(
        "invalid-arity",
        `${name} takes ${def.params.length} argument(s), got ${args.length}`,
      );
    }
    if (this.definitionDepth === DEFINITION_DEPTH)
      throw new Fault(
        "definition-depth",
        `definition "${name}" calls itself too deeply`,
      );
    this.definitionDepth++;
    try {
      return this.evaluate(def.body, this.bind(def.params, args, name));
    } finally {
      this.definitionDepth--;
    }
  }
}
