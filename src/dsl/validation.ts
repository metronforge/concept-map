import type { Span, TypeRef } from "./ast.js";
import { validateSteps } from "./validate-steps.js";
import { checkTypes } from "./checker/program.js";
import { suggest } from "./suggestions.js";
import { DslModelError } from "./errors.js";
import { appearance, arrowStyles } from "./presentation.js";
import { validateShow } from "./validate-show.js";
import type { Program } from "./program-types.js";

function validateNames(p: Program): void {
  const declared = new Map<string, Span>();
  const claim = (name: string, span: Span, what: string) => {
    const previous = declared.get(name);
    if (previous) {
      throw new DslModelError(
        `${what} "${name}" is already declared at ${previous.file}:${previous.line}`,
        span,
        undefined,
        { code: "duplicate-declaration" },
      );
    }
    declared.set(name, span);
  };
  for (const v of p.values) claim(v.name, v.span, "value type");
  for (const e of p.entities) claim(e.name, e.span, "entity");
  for (const d of p.defines) claim(d.name, d.span, "definition");
  for (const o of p.ops) claim(o.name, o.span, "operation");
  for (const i of p.instances) claim(i.name, i.span, "instance");
}

function validateRules(p: Program): void {
  const declared = new Map<string, Span>();
  for (const { name, span } of p.rules ?? []) {
    const previous = declared.get(name);
    if (previous)
      throw new DslModelError(
        `rule "${name}" is already declared at ${previous.file}:${previous.line}:${previous.column}`,
        span,
        undefined,
        { code: "duplicate-declaration" },
      );
    declared.set(name, span);
  }
}

function duplicate(message: string, span: Span): never {
  throw new DslModelError(message, span, undefined, {
    code: "duplicate-declaration",
  });
}

function typeNames(
  type: TypeRef,
  values: ReadonlySet<string>,
  entities: ReadonlySet<string>,
) {
  const names = [...values, ...entities];
  if (type.kind === "named" && !type.optional)
    names.push("number", "boolean", "text");
  return names;
}

function validateTypes(p: Program, entities: ReadonlySet<string>): void {
  const values = new Set(p.values.map((v) => v.name));
  const checkType = (t: TypeRef, span: Span) => {
    const name =
      t.kind === "named" ? t.name : t.kind === "set" ? t.of : undefined;
    if (name !== undefined && !values.has(name) && !entities.has(name)) {
      throw new DslModelError(`unknown type "${name}"`, span, undefined, {
        code: "unknown-type",
        fix: suggest(name, typeNames(t, values, entities)),
      });
    }
  };

  for (const e of p.entities) {
    const names = new Set<string>();
    for (const prop of e.properties) {
      if (names.has(prop.name)) {
        duplicate(`entity ${e.name} declares "${prop.name}" twice`, e.span);
      }
      names.add(prop.name);
      checkType(prop.type, e.span);
    }
  }
  for (const d of p.defines)
    for (const param of d.params) checkType(param.type, d.span);
  for (const o of p.ops) {
    for (const param of o.params) checkType(param.type, o.span);
    if (o.performer) checkType(o.performer.type, o.span);
    const outcomeNames = new Set<string>();
    for (const out of o.outcomes) {
      if (outcomeNames.has(out.name)) {
        duplicate(
          `operation ${o.name} declares outcome "${out.name}" twice`,
          o.span,
        );
      }
      outcomeNames.add(out.name);
    }
  }
}

function validateInstances(p: Program, entities: ReadonlySet<string>): void {
  for (const i of p.instances) {
    if (!entities.has(i.type)) {
      throw new DslModelError(
        `instance ${i.name}: "${i.type}" is not an entity`,
        i.span,
        undefined,
        { code: "unknown-type", fix: suggest(i.type, entities) },
      );
    }
  }
  const instances = new Set(p.instances.map((i) => i.name));
  for (const pl of p.places) {
    for (const name of [pl.subject, pl.reference]) {
      if (!instances.has(name))
        throw new DslModelError(
          `place: unknown instance "${name}"`,
          pl.span,
          undefined,
          { code: "unknown-instance", fix: suggest(name, instances) },
        );
    }
  }
}

export function validate(p: Program): void {
  validateNames(p);
  validateRules(p);
  const entities = new Set(p.entities.map((e) => e.name));
  validateTypes(p, entities);
  validateInstances(p, entities);
  validateSteps(p);
  checkTypes(p);
  appearance(p);
  arrowStyles(p);
  for (const scenario of p.scenarios) validateShow(p, scenario.show ?? []);
}
