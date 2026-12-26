import type { Assignment, OpDecl } from "../ast.js";
import type { FlatScenario, Program } from "../program-types.js";
import { Expressions } from "./expressions.js";
import type { Env, Owner } from "./scope.js";

const EMPTY: Env = new Map();

class ProgramChecker extends Expressions {
  run(): void {
    const { entities, defines, rules = [], ops, scenarios } = this.program;
    for (const { name, properties, span } of entities) {
      this.owner = { span };
      for (const { name: property, type, default: value } of properties)
        if (value) this.assignable(value, type, `${name}.${property}`, EMPTY);
    }
    for (const definition of defines) this.result(definition);
    for (const { body, span } of rules) {
      this.owner = { span };
      this.condition(body, EMPTY);
    }
    for (const op of ops) this.operation(op);
    for (const scenario of scenarios) this.scenario(scenario);
  }

  private operation(op: OpDecl): void {
    this.owner = { span: op.span };
    const env = this.bind(
      op.performer ? [...op.params, op.performer] : op.params,
    );
    for (const condition of op.requires) this.condition(condition, env);
    this.assignments(op.effects, env);
    for (const { when, effects } of op.outcomes) {
      if (when) this.condition(when, env);
      this.assignments(effects, env);
    }
  }

  private scenario({ name, span, start, steps, ends }: FlatScenario): void {
    const owner: Owner = { span, scenario: name };
    this.owner = owner;
    this.assignments(start, EMPTY);
    for (const step of steps) {
      this.owner = { span: step.span, scenario: name, step: step.label };
      const op = this.program.ops.find((o) => o.name === step.op)!;
      this.arguments(op.params, step.args, op.name, EMPTY);
      if (op.performer && step.by !== undefined)
        this.assignable(
          { kind: "name", name: step.by, text: step.by },
          op.performer.type,
          `performer of ${op.name}`,
          EMPTY,
        );
    }
    this.owner = owner;
    for (const { conditions } of ends)
      for (const condition of conditions) this.condition(condition, EMPTY);
  }

  private assignments(list: readonly Assignment[], env: Env): void {
    for (const { target, value, span } of list) {
      const path = target.join(".");
      const [head, ...rest] = target;
      const property = rest.pop();
      if (head === undefined || property === undefined)
        this.fail(
          `cannot assign to "${path}": name an entity's property`,
          span,
        );
      let owner = this.nameType(head, env, span);
      for (const link of rest) {
        if (owner.kind !== "entity")
          this.fail(`${path}: ${link} is reached through a non-entity`, span);
        owner = this.declared(this.propertyType(owner.name, link, span));
      }
      if (owner.kind !== "entity")
        this.fail(`${path}: the owner is none or not an entity`, span);
      const type = this.propertyType(owner.name, property, span);
      this.assignable(value, type, path, env);
    }
  }
}

/** Checks every expression once, whether or not a scenario reaches it.
 * Values that may be none and ranges of numbers stay questions for the run. */
export function checkTypes(program: Program): void {
  new ProgramChecker(program).run();
}
