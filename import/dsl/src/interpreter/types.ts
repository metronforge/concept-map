import type {
  Assignment,
  EntityDecl,
  Expr,
  Param,
  TypeRef,
  ValueDecl,
} from "../ast.js";
import type { Program } from "../program.js";
import {
  equal,
  Fault,
  implicitValue,
  isEnum,
  isRef,
  isSet,
  show,
  type Change,
  type Env,
  type State,
  type Val,
} from "./values.js";

/** State and type checks for one scenario. Assignments read the state before any writes. */
export abstract class TypedState {
  private readonly state: State = {};
  private readonly values: Map<string, ValueDecl>;
  private readonly entities: Map<string, EntityDecl>;
  protected readonly instanceTypes: Map<string, string>;
  protected readonly enumMembers = new Set<string>();

  constructor(readonly program: Program) {
    this.values = new Map(program.values.map((v) => [v.name, v]));
    this.entities = new Map(program.entities.map((e) => [e.name, e]));
    this.instanceTypes = new Map(
      program.instances.map((i) => [i.name, i.type]),
    );
    for (const v of program.values) {
      if (v.def.kind === "enum")
        for (const m of v.def.members) this.enumMembers.add(m);
    }
  }

  abstract evaluate(e: Expr, env: Env): Val;

  snapshot(): State {
    return structuredClone(this.state);
  }

  // ----- reading -----

  private entityOf(ref: string): EntityDecl {
    const type = this.instanceTypes.get(ref);
    const entity = type === undefined ? undefined : this.entities.get(type);
    if (!entity) throw new Fault(`unknown instance "${ref}"`);
    return entity;
  }

  private propertyType(ref: string, property: string): TypeRef {
    const entity = this.entityOf(ref);
    const prop = entity.properties.find((p) => p.name === property);
    if (!prop) throw new Fault(`${entity.name} has no property "${property}"`);
    return prop.type;
  }

  read(ref: string, property: string): Val {
    const type = this.propertyType(ref, property);
    const value = this.state[ref]?.[property] ?? implicitValue(type);
    if (value !== undefined) return value;
    throw new Fault(`${ref}.${property} is not set`);
  }

  // ----- type conformance -----

  conform(value: Val, type: TypeRef, what: string): void {
    const fail = (expected: string) => {
      throw new Fault(`${what} must be ${expected}, got ${show(value)}`);
    };
    switch (type.kind) {
      case "number":
        if (typeof value !== "number") fail("a number");
        return;
      case "boolean":
        if (typeof value !== "boolean") fail("true or false");
        return;
      case "text":
        if (typeof value !== "string") fail("text");
        return;
      case "set": {
        if (!isSet(value)) return fail(`a set of ${type.of}`);
        for (const item of value.set)
          this.conformNamed(item, type.of, false, `an element of ${what}`);
        return;
      }
      case "named":
        this.conformNamed(value, type.name, type.optional, what);
        return;
    }
  }

  private conformNamed(
    value: Val,
    name: string,
    optional: boolean,
    what: string,
  ): void {
    if (value === null) {
      if (optional) return;
      throw new Fault(`${what} cannot be none`);
    }
    const entity = this.entities.get(name);
    if (entity) {
      if (!isRef(value) || this.instanceTypes.get(value.ref) !== name) {
        throw new Fault(`${what} must be a ${name}, got ${show(value)}`);
      }
      return;
    }
    const decl = this.values.get(name);
    if (!decl) throw new Fault(`unknown type "${name}"`);
    const def = decl.def;
    switch (def.kind) {
      case "enum":
        if (!isEnum(value) || !def.members.includes(value.enum)) {
          throw new Fault(
            `${what} must be one of ${def.members.join(" | ")}, got ${show(value)}`,
          );
        }
        return;
      case "number":
        if (typeof value !== "number")
          throw new Fault(`${what} must be a number, got ${show(value)}`);
        if (
          (def.min !== undefined && value < def.min) ||
          (def.max !== undefined && value > def.max)
        ) {
          throw new Fault(
            `${what} = ${value} is outside ${def.min}..${def.max}`,
          );
        }
        return;
      case "boolean":
        if (typeof value !== "boolean")
          throw new Fault(`${what} must be true or false, got ${show(value)}`);
        return;
      case "text":
        if (typeof value !== "string")
          throw new Fault(`${what} must be text, got ${show(value)}`);
        return;
    }
  }

  bind(
    params: readonly Param[],
    args: readonly Val[],
    owner: string,
  ): Map<string, Val> {
    const env = new Map<string, Val>();
    params.forEach((p, i) => {
      const value = args[i] ?? null;
      this.conform(value, p.type, `argument "${p.name}" of ${owner}`);
      env.set(p.name, value);
    });
    return env;
  }

  // ----- writing -----

  /** Resolves a target path to (instance, property) without changing anything. */
  private target(
    path: readonly string[],
    env: Env,
  ): { ref: string; property: string } {
    const [head, ...rest] = path;
    const property = rest.pop();
    if (head === undefined || property === undefined) {
      throw new Fault(
        `cannot assign to "${path.join(".")}": name an entity's property`,
      );
    }
    let current = this.evaluate({ kind: "name", name: head, text: head }, env);
    for (const p of rest) {
      if (!isRef(current))
        throw new Fault(
          `${path.join(".")}: ${p} is reached through a non-entity`,
        );
      current = this.read(current.ref, p);
    }
    if (!isRef(current))
      throw new Fault(`${path.join(".")}: the owner is none or not an entity`);
    return { ref: current.ref, property };
  }

  /** Evaluates every assignment against the current state, then applies them all. */
  assign(assignments: readonly Assignment[], env: Env): Change[] {
    const planned = assignments.map((a) => {
      const { ref, property } = this.target(a.target, env);
      const value = this.evaluate(a.value, env);
      this.conform(
        value,
        this.propertyType(ref, property),
        `${ref}.${property}`,
      );
      return { ref, property, value };
    });
    const changes: Change[] = [];
    for (const { ref, property, value } of planned) {
      const record = (this.state[ref] ??= {});
      const from = record[property];
      if (from === undefined || !equal(from, value)) {
        changes.push({ entity: ref, property, from, to: value });
      }
      record[property] = value;
    }
    return changes;
  }
}
