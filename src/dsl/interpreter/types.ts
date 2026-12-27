import type {
  Assignment,
  EntityDecl,
  Expr,
  Param,
  TypeRef,
  ValueDecl,
} from "../ast.js";
import { conformValue, invalidType } from "./declared-value.js";
import type { Program } from "../program.js";
import { checkSingleValues, type Group } from "./single-values.js";
import {
  equal,
  Fault,
  implicitValue,
  isRef,
  isSet,
  type Change,
  type Env,
  type State,
  type Val,
} from "./values.js";

// Snapshotting uses the standard browser and Node API without DOM types.
declare function structuredClone(value: State): State;

/** State and type checks for one scenario. Assignments read the state before any writes. */
export abstract class TypedState {
  private readonly values: Map<string, ValueDecl>;
  private readonly entities: Map<string, EntityDecl>;
  protected readonly instanceTypes: Map<string, string>;
  protected readonly enumMembers = new Set<string>();

  constructor(
    readonly program: Program,
    protected state: State = {},
  ) {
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

  private entityOf(ref: string): EntityDecl {
    const type = this.instanceTypes.get(ref);
    const entity = type === undefined ? undefined : this.entities.get(type);
    if (!entity)
      throw new Fault("unknown-instance", `unknown instance "${ref}"`);
    return entity;
  }

  private propertyType(ref: string, property: string): TypeRef {
    const entity = this.entityOf(ref);
    const prop = entity.properties.find((p) => p.name === property);
    if (!prop)
      throw new Fault(
        "unknown-property",
        `${entity.name} has no property "${property}"`,
      );
    return prop.type;
  }

  read(ref: string, property: string): Val {
    const type = this.propertyType(ref, property);
    const value = this.state[ref]?.[property] ?? implicitValue(type);
    if (value !== undefined) return value;
    throw new Fault("unset-value", `${ref}.${property} is not set`);
  }

  conform(value: Val, type: TypeRef, what: string): void {
    const fail = (expected: string): never => {
      throw invalidType(value, what, expected);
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
      throw new Fault("invalid-value", `${what} cannot be none`);
    }
    const entity = this.entities.get(name);
    if (entity) {
      if (!isRef(value) || this.instanceTypes.get(value.ref) !== name) {
        throw invalidType(value, what, `a ${name}`);
      }
      return;
    }
    const decl = this.values.get(name);
    if (!decl) throw new Fault("unknown-type", `unknown type "${name}"`);
    conformValue(value, decl.def, what);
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

  /** Resolves a target path to (instance, property) without changing anything. */
  target(path: readonly string[], env: Env): { ref: string; property: string } {
    const [head, ...rest] = path;
    const property = rest.pop();
    if (head === undefined || property === undefined) {
      throw invalidAssignment(path);
    }
    let current = this.evaluate({ kind: "name", name: head, text: head }, env);
    for (const p of rest) {
      if (!isRef(current))
        throw new Fault(
          "invalid-target",
          `${path.join(".")}: ${p} is reached through a non-entity`,
        );
      current = this.read(current.ref, p);
    }
    if (!isRef(current))
      throw new Fault(
        "invalid-type",
        `${path.join(".")}: the owner is none or not an entity`,
      );
    return { ref: current.ref, property };
  }

  /** Evaluates every assignment against the current state, then applies them all. */
  assign(from: readonly Assignment[], env: Env, group?: Group): Change[] {
    const planned = from.map((a) => {
      const { ref, property } = this.target(a.target, env);
      const value = this.evaluate(a.value, env);
      this.conform(
        value,
        this.propertyType(ref, property),
        `${ref}.${property}`,
      );
      return { ref, property, value, from: a };
    });
    if (group) checkSingleValues(planned, group);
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

function invalidAssignment(path: readonly string[]): Fault {
  return new Fault(
    "invalid-target",
    `cannot assign to "${path.join(".")}"`,
    "name an entity's property",
  );
}
