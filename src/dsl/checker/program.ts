import type { Assignment, Expr, OpDecl, Param } from "../ast.js";
import { stepPosition } from "../ast/step-position.js";
import { suggest } from "../suggestions.js";
import { DslModelError } from "../errors.js";
import type { FlatScenario, FlatStep, Program } from "../program-types.js";
import { Expressions } from "./expressions.js";
import type { Env, Owner } from "./scope.js";

const EMPTY: Env = new Map();

class ProgramChecker extends Expressions {
  private readonly errors: DslModelError[] = [];

  run(): readonly DslModelError[] {
    const { entities, defines, rules = [], ops, scenarios } = this.program;
    for (const { name, properties, span } of entities)
      for (const { name: property, type, default: value } of properties)
        if (value)
          this.attempt({ span }, () =>
            this.assignable(value, type, `${name}.${property}`, EMPTY),
          );
    // The result of a wrong definition is unknown, so its callers stay silent.
    for (const definition of defines)
      this.attempt(definition, () => this.result(definition));
    for (const rule of rules)
      this.attempt(rule, () => this.condition(rule.body, EMPTY));
    for (const op of ops) this.operation(op);
    for (const scenario of scenarios) this.scenario(scenario);
    return this.errors;
  }

  /** One part of a declaration. Its error does not stop the other parts. */
  private attempt({ span, scenario, step }: Owner, check: () => void): void {
    this.owner = { span, scenario, step };
    try {
      check();
    } catch (error) {
      if (!(error instanceof DslModelError)) throw error;
      // A repeated step has the same error every time.
      if (!this.errors.some(({ message }) => message === error.message))
        this.errors.push(error);
    }
  }

  private conditions(list: readonly Expr[], owner: Owner, env: Env): void {
    for (const condition of list)
      this.attempt(owner, () => this.condition(condition, env));
  }

  private operation({ span, ...op }: OpDecl): void {
    const env = this.bind(
      op.performer ? [...op.params, op.performer] : op.params,
    );
    this.conditions(op.requires, { span }, env);
    this.assignments(op.effects, { span }, env);
    for (const { when, effects } of op.outcomes) {
      if (when) this.conditions([when], { span }, env);
      this.assignments(effects, { span }, env);
    }
  }

  private scenario({ name, span, start, steps, ends }: FlatScenario): void {
    const owner: Owner = { span, scenario: name };
    this.assignments(start, owner, EMPTY);
    for (const step of steps) this.step(step, name);
    for (const { conditions } of ends)
      this.conditions(conditions, owner, EMPTY);
  }

  private step(step: FlatStep, scenario: string): void {
    const op = this.program.ops.find((o) => o.name === step.op)!;
    const owner = { span: step.span, scenario, step: step.label };
    this.attempt(owner, () =>
      this.arguments(op.params, step.args, op.name, EMPTY),
    );
    const { performer } = op;
    const { by } = step;
    if (performer && by !== undefined)
      this.attempt(owner, () =>
        this.performer(step, by, op.name, performer.type),
      );
  }

  private performer(
    step: FlatStep,
    name: string,
    op: string,
    type: Param["type"],
  ): void {
    if (!this.knownName(name, EMPTY)) {
      const { start, end } = stepPosition(step.span, "by");
      const instances = this.program.instances.filter(
        (instance) => step.lane === undefined || instance.name === step.lane,
      );
      const candidates =
        type.kind === "named"
          ? instances.filter((instance) => instance.type === type.name)
          : [];
      this.fail(
        `unknown name "${name}"`,
        start,
        "unknown-instance",
        suggest(
          name,
          candidates.map((instance) => instance.name),
        ),
        end,
      );
    }
    this.assignable(
      { kind: "name", name, text: name },
      type,
      `performer of ${op}`,
      EMPTY,
    );
  }

  private assignments(
    list: readonly Assignment[],
    owner: Owner,
    env: Env,
  ): void {
    for (const assignment of list)
      this.attempt(owner, () => this.assignment(assignment, env));
  }

  private assignment({ target, value, span }: Assignment, env: Env): void {
    const path = target.join(".");
    const [head, ...rest] = target;
    const property = rest.pop();
    if (head === undefined || property === undefined)
      this.fail(
        `cannot assign to "${path}"`,
        span,
        "invalid-target",
        "name an entity's property",
      );
    let owner = this.nameType(head, env, span);
    for (const link of rest) {
      if (owner.kind !== "entity")
        this.fail(
          `${path}: ${link} is reached through a non-entity`,
          span,
          "invalid-target",
        );
      owner = this.declared(this.propertyType(owner.name, link, span));
    }
    if (owner.kind !== "entity")
      this.fail(
        `${path}: the owner is none or not an entity`,
        span,
        "invalid-target",
      );
    const type = this.propertyType(owner.name, property, span);
    this.assignable(value, type, path, env);
  }
}

/** File by file, and in a file from top to bottom. */
function byPlace(files: readonly string[]) {
  return (
    { data: { span: a } }: DslModelError,
    { data: { span: b } }: DslModelError,
  ) =>
    files.indexOf(a!.file) - files.indexOf(b!.file) ||
    a!.line - b!.line ||
    a!.column - b!.column;
}

/** Checks every expression once, whether or not a scenario reaches it.
 * Values that may be none and ranges of numbers stay questions for the run.
 * Throws the first error with the others attached. */
export function checkTypes(program: Program): void {
  const errors = new ProgramChecker(program).run();
  const [first, ...others] = [...errors].sort(
    byPlace([...new Set(errors.map(({ data }) => data.span!.file))]),
  );
  if (!first) return;
  if (others.length) first.others = others;
  throw first;
}
