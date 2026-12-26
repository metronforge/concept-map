import type {
  ArrowDecl,
  Assignment,
  EntityDecl,
  DefineDecl,
  FileAst,
  InstanceDecl,
  OpDecl,
  LookDecl,
  Param,
  Span,
  TypeRef,
  ValueDef,
} from "../ast.js";
import { position } from "../parser/comments.js";
import { around, clauses, decimal, expression, quote } from "./expressions.js";
import { block, line } from "./layout.js";

function typeName(type: TypeRef): string {
  if (type.kind === "set") return "set of " + type.of;
  if (type.kind === "named") return type.name + (type.optional ? "?" : "");
  return type.kind;
}

function valueType(def: ValueDef): string {
  if (def.kind === "enum") return def.members.join(" | ");
  if (def.kind !== "number") return def.kind;
  let text = "number";
  if (def.min !== undefined && def.max !== undefined)
    text += ` ${decimal(def.min)}..${decimal(def.max)}`;
  if (def.unit !== undefined) text += " unit " + quote(def.unit);
  return text;
}

function param(p: Param): string {
  return p.name + ": " + typeName(p.type);
}

function effect(a: Assignment): string {
  return line(a.span, `effect ${a.target.join(".")} := ${expression(a.value)}`);
}

function operation(op: OpDecl): string {
  let header = `op ${op.name}(${op.params.map(param).join(", ")})`;
  if (op.performer) header += " by " + param(op.performer);
  if (op.details !== undefined) header += " details " + quote(op.details);
  // The grammar permits requirements, effects and outcomes in any order.
  const body: { offset: number; text: string }[] = [];
  function add(key: object, text: string): void {
    body.push({ offset: position(key)?.offset ?? 0, text });
  }
  for (const r of op.requires)
    add(r, line(r, around("requires ", clauses(r)), 2));
  for (const a of op.effects) add(a.span, effect(a));
  for (const o of op.outcomes) {
    const name = "outcome " + o.name;
    const title = o.when ? around(name + " when ", clauses(o.when)) : name;
    add(o, block(o, title, o.effects.map(effect), true, 2));
  }
  body.sort((a, b) => a.offset - b.offset);
  return block(
    op.span,
    header,
    body.map((b) => b.text),
    true,
  );
}

import { scenario } from "./scenario.js";

type Kind =
  | "arrow"
  | "look"
  | "icon"
  | "use"
  | "value"
  | "entity"
  | "define"
  | "rule"
  | "op"
  | "instance"
  | "place"
  | "scenario";

/** Kinds that print on one line and read best as a group. */
const GROUPED = new Set<Kind>([
  "use",
  "value",
  "define",
  "rule",
  "instance",
  "place",
  "look",
  "arrow",
  "icon",
]);

interface Part {
  readonly kind: Kind;
  readonly span: Span;
  readonly text: string;
}

/**
 * One blank line between declarations, except inside a run of one-line
 * declarations of the same kind. There a leading comment or the author's
 * blank line starts a new group.
 */
function joinParts(parts: readonly Part[]): string {
  return parts
    .map((p, i) => {
      const prev = parts[i - 1];
      if (!prev) return p.text;
      const together =
        prev.kind === p.kind &&
        GROUPED.has(p.kind) &&
        !p.text.startsWith("//") &&
        !position(p.span)?.blank;
      return (together ? "\n" : "\n\n") + p.text;
    })
    .join("");
}

function entity(e: EntityDecl): string {
  const body = e.properties.map((p) =>
    line(p, param(p) + (p.default ? " = " + expression(p.default) : "")),
  );
  return block(e.span, "entity " + e.name, body);
}

function definition(d: DefineDecl): string {
  const header = `define ${d.name}(${d.params.map(param).join(", ")}) = `;
  return line(d.span, around(header, clauses(d.body)));
}

function look(decl: LookDecl): string {
  const parts = ["look", decl.entity];
  if (decl.icon) parts.push("icon", decl.icon);
  if (decl.shape) parts.push("shape", decl.shape);
  if (decl.color !== undefined) parts.push("color", quote(decl.color));
  return line(decl.span, parts.join(" "));
}

function arrow({ op, outcome, label, line: pattern, color, span }: ArrowDecl) {
  const parts = ["arrow", op];
  if (outcome) parts.push("outcome", outcome);
  parts.push(quote(label));
  if (pattern) parts.push("line", pattern);
  if (color !== undefined) parts.push("color", quote(color));
  return line(span, parts.join(" "));
}

function instance(i: InstanceDecl): string {
  const label = i.label === undefined ? "" : " " + quote(i.label);
  return line(i.span, `${i.name}: ${i.type}${label}`);
}

/** Print one file, retaining the source order across declaration kinds.
 * @beta
 * @experimental
 */
export function print(ast: FileAst): string {
  const parts: Part[] = [];
  function add(kind: Kind, { span }: { span: Span }, text: string): void {
    parts.push({ kind, span, text });
  }
  for (const use of ast.uses)
    add("use", use, line(use.span, "use " + quote(use.path)));
  for (const v of ast.values)
    add("value", v, line(v.span, `value ${v.name} = ${valueType(v.def)}`));
  for (const e of ast.entities) add("entity", e, entity(e));
  for (const d of ast.defines) add("define", d, definition(d));
  for (const rule of ast.rules ?? [])
    add(
      "rule",
      rule,
      line(rule.span, around(`rule ${rule.name} = `, clauses(rule.body))),
    );
  for (const decl of ast.arrows ?? []) add("arrow", decl, arrow(decl));
  for (const decl of ast.looks ?? []) add("look", decl, look(decl));
  for (const icon of ast.icons ?? [])
    add("icon", icon, line(icon.span, `icon ${icon.id} ${quote(icon.path)}`));
  for (const op of ast.ops) add("op", op, operation(op));
  for (const i of ast.instances) add("instance", i, instance(i));
  for (const p of ast.places)
    add(
      "place",
      p,
      line(p.span, `place ${p.subject} ${p.relation} ${p.reference}`),
    );
  for (const s of ast.scenarios) add("scenario", s, scenario(s));
  parts.sort(
    (a, b) => a.span.line - b.span.line || a.span.column - b.span.column,
  );
  const text = parts.length ? joinParts(parts) + "\n" : "";
  return text + line(ast, "");
}
