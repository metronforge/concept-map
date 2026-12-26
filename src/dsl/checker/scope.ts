import type { EntityDecl, Expr, Span, TypeRef, ValueDecl } from "../ast.js";
import { expressionSpan } from "../ast/position.js";
import { DslModelError } from "../errors.js";
import type { ErrorCode } from "../error-codes.js";
import { suggest } from "../suggestions.js";
import type { Program } from "../program-types.js";
import { canEqual, describe, UNKNOWN, type Known } from "./types.js";

export type Env = ReadonlyMap<string, Known>;

/** The declaration that is being checked; places errors without a position. */
export interface Owner {
  readonly span: Span;
  readonly scenario?: string;
  readonly step?: string;
}

/** Names and declared types of one program. */
export class Scope {
  private readonly values: ReadonlyMap<string, ValueDecl>;
  private readonly entities: ReadonlyMap<string, EntityDecl>;
  private readonly names = new Map<string, Known>();
  protected owner!: Owner;

  constructor(readonly program: Program) {
    this.values = new Map(program.values.map((v) => [v.name, v]));
    this.entities = new Map(program.entities.map((e) => [e.name, e]));
    for (const { def } of program.values)
      if (def.kind === "enum")
        for (const member of def.members)
          this.names.set(member, { kind: "enum", members: [member] });
    // As in the interpreter, an instance hides an enumeration member.
    for (const { name, type } of program.instances)
      this.names.set(name, { kind: "entity", name: type });
  }

  protected fail(
    message: string,
    at?: Expr | Span,
    code: ErrorCode = "invalid-type",
    fix?: string,
    end?: Span,
  ): never {
    const span = at && ("kind" in at ? expressionSpan(at) : at);
    const { scenario, step } = this.owner;
    throw new DslModelError(
      message,
      span ?? this.owner.span,
      scenario === undefined ? undefined : { scenario, step },
      { code, fix, end },
    );
  }

  protected knownName(name: string, env: Env): Known | undefined {
    return env.get(name) ?? this.names.get(name);
  }

  protected nameType(name: string, env: Env, at?: Expr | Span): Known {
    const type = this.knownName(name, env);
    return (
      type ??
      this.fail(
        `unknown name "${name}"`,
        at,
        "unknown-name",
        suggest(name, [
          ...env.keys(),
          ...this.names.keys(),
          ...(at && "kind" in at ? ["true", "false", "none"] : []),
        ]),
      )
    );
  }

  protected propertyType(
    entity: string,
    property: string,
    at?: Expr | Span,
  ): TypeRef {
    const properties = this.entities.get(entity)!.properties;
    const found = properties.find(({ name }) => name === property);
    return (
      found?.type ??
      this.fail(
        `${entity} has no property "${property}"`,
        at,
        "unknown-property",
        suggest(
          property,
          properties.map(({ name }) => name),
        ),
      )
    );
  }

  protected declared(type: TypeRef): Known {
    if (type.kind === "set")
      return {
        kind: "set",
        items: [{ type: this.named(type.of), text: type.of }],
      };
    return type.kind === "named" ? this.named(type.name) : { kind: type.kind };
  }

  private named(name: string): Known {
    if (this.entities.has(name)) return { kind: "entity", name };
    const def = this.values.get(name)?.def;
    if (!def) return UNKNOWN;
    return def.kind === "enum" || def.kind === "number"
      ? def
      : { kind: def.kind };
  }

  /** Why a value of a known type can never be stored where `type` is declared. */
  protected mismatch(
    found: Known,
    type: TypeRef,
    what: string,
    text: string,
  ): string | undefined {
    if (found.kind === "unknown") return;
    if (found.kind === "none" && type.kind === "named")
      return type.optional ? undefined : `${what} cannot be none`;
    const wanted = this.declared(type);
    if (wanted.kind === "set" && found.kind === "set" && type.kind === "set") {
      const element = {
        kind: "named",
        name: type.of,
        optional: false,
      } as const;
      return found.items
        .map((item) =>
          this.mismatch(item.type, element, `an element of ${what}`, item.text),
        )
        .find((problem) => problem !== undefined);
    }
    // canEqual accepts none, which only an optional type can hold.
    if (found.kind !== "none" && canEqual(found, wanted)) return;
    return `${what} must be ${describe(wanted, type)}, got ${text}`;
  }
}
