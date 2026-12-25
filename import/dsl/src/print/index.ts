import type {
  Assignment,
  FileAst,
  OpDecl,
  Param,
  ScenarioDecl,
  ScenarioItem,
  Span,
  Step,
  TypeRef,
  ValueDef,
} from "../ast.js";
import { position } from "../parser/comments.js";
import { args, conditions, decimal, expression, quote } from "./expressions.js";
import { block, line, stepLines } from "./layout.js";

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
  for (const r of op.requires) add(r, line(r, "requires " + expression(r)));
  for (const a of op.effects) add(a.span, effect(a));
  for (const o of op.outcomes) {
    const title =
      "outcome " + o.name + (o.when ? " when " + expression(o.when) : "");
    add(o, block(o, title, o.effects.map(effect), true));
  }
  body.sort((a, b) => a.offset - b.offset);
  return block(
    op.span,
    header,
    body.map((b) => b.text),
    true,
  );
}

function step(s: Step, indent: number): string {
  const attributes: string[] = [];
  if (s.by) attributes.push("by " + s.by);
  if (s.outcome) attributes.push("outcome " + s.outcome);
  if (s.actual !== undefined) attributes.push("actual " + quote(s.actual));
  if (s.note !== undefined) attributes.push("note " + quote(s.note));
  if (s.after) attributes.push("after " + s.after.map(quote).join(", "));

  return stepLines(
    s.span,
    `step ${quote(s.label)}: ${s.op}(${args(s.args)})`,
    attributes,
    indent,
  );
}

function items(list: readonly ScenarioItem[], indent: number): string[] {
  return list.map((item) => {
    switch (item.kind) {
      case "step":
        return step(item, indent);
      case "repeat":
        return block(
          item.span,
          "repeat " + decimal(item.times),
          items(item.items, indent + 2),
        );
      case "parallel":
        return block(
          item.span,
          "parallel",
          item.lanes.map((lane) =>
            block(
              lane.span,
              "lane " + lane.actor,
              items(lane.items, indent + 4),
            ),
          ),
        );
    }
  });
}

function scenario(s: ScenarioDecl): string {
  const body: string[] = [];
  if (s.view)
    body.push(line(s, ["view", s.view, ...(s.viewOf ?? [])].join(" ")));
  if (s.start.length || position(s.start)) {
    const start = s.start.map((a) =>
      line(a.span, a.target.join(".") + " = " + expression(a.value)),
    );
    body.push(block(s.start, "start", start));
  }
  body.push(...items(s.items, 2));
  for (const end of s.ends) {
    const checks = conditions(end.conditions).map((text, i) =>
      line(end.conditions[i]!, text),
    );
    body.push(block(end.span, "end " + quote(end.label), checks));
  }
  return block(s.span, "scenario " + quote(s.name), body);
}

type Kind =
  | "use"
  | "value"
  | "entity"
  | "define"
  | "op"
  | "instance"
  | "place"
  | "scenario";

/** Kinds that print on one line and read best as a group. */
const GROUPED = new Set<Kind>(["use", "value", "define", "instance", "place"]);

/**
 * One blank line between declarations, except inside a run of one-line
 * declarations of the same kind; a leading comment starts a new group.
 */
function joinParts(parts: readonly { kind: Kind; text: string }[]): string {
  return parts
    .map((p, i) => {
      const prev = parts[i - 1];
      if (!prev) return p.text;
      const together =
        prev.kind === p.kind && GROUPED.has(p.kind) && !p.text.startsWith("//");
      return (together ? "\n" : "\n\n") + p.text;
    })
    .join("");
}

/** Print one file, retaining the source order across declaration kinds. */
export function print(ast: FileAst): string {
  const parts: { kind: Kind; span: Span; text: string }[] = [];
  function add(kind: Kind, { span }: { span: Span }, text: string): void {
    parts.push({ kind, span, text });
  }
  for (const use of ast.uses)
    add("use", use, line(use.span, "use " + quote(use.path)));
  for (const v of ast.values)
    add("value", v, line(v.span, `value ${v.name} = ${valueType(v.def)}`));
  for (const e of ast.entities) {
    const body = e.properties.map((p) =>
      line(p, param(p) + (p.default ? " = " + expression(p.default) : "")),
    );
    add("entity", e, block(e.span, "entity " + e.name, body));
  }
  for (const d of ast.defines) {
    add(
      "define",
      d,
      line(
        d.span,
        `define ${d.name}(${d.params.map(param).join(", ")}) = ${expression(d.body)}`,
      ),
    );
  }
  for (const op of ast.ops) add("op", op, operation(op));
  for (const i of ast.instances) {
    add(
      "instance",
      i,
      line(
        i.span,
        `${i.name}: ${i.type}` +
          (i.label === undefined ? "" : " " + quote(i.label)),
      ),
    );
  }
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
