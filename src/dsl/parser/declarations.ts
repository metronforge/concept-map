import type {
  ArrowDecl,
  DefineDecl,
  EntityDecl,
  InstanceDecl,
  IconDecl,
  LookDecl,
  OpDecl,
  PlaceDecl,
  Property,
  ScenarioDecl,
  TypeRef,
  UseDecl,
  ValueDecl,
  ValueDef,
} from "../ast.js";
import { expression } from "./expressions.js";
import type { Reader } from "./reader.js";

export type TopDecl =
  | { kind: "arrow"; decl: ArrowDecl }
  | { kind: "look"; decl: LookDecl }
  | { kind: "icon"; decl: IconDecl }
  | { kind: "use"; decl: UseDecl }
  | { kind: "value"; decl: ValueDecl }
  | { kind: "entity"; decl: EntityDecl }
  | { kind: "define"; decl: DefineDecl }
  | { kind: "rule"; decl: Pick<DefineDecl, "name" | "body" | "span"> }
  | { kind: "op"; decl: OpDecl }
  | { kind: "instance"; decl: InstanceDecl }
  | { kind: "place"; decl: PlaceDecl }
  | { kind: "scenario"; decl: ScenarioDecl };

export function valueDecl(reader: Reader): TopDecl {
  const kw = reader.take("value");
  const name = reader.name();
  reader.take("=");
  return {
    kind: "value",
    decl: { name, def: valueDef(reader), span: reader.span(kw) },
  };
}

function valueDef(reader: Reader): ValueDef {
  reader.rejectComposite(":");
  if (reader.accept("number")) return numberDef(reader);
  if (reader.at("boolean", "text")) return { kind: scalar(reader) };
  const members = [reader.name()];
  while (reader.accept("|")) members.push(reader.name());
  return { kind: "enum", members };
}

function scalar(reader: Reader): "boolean" | "text" {
  return reader.take("boolean", "text").kind as "boolean" | "text";
}

function numberDef(reader: Reader): ValueDef {
  let bounds: { min: number; max: number } | undefined;
  if (reader.at("number literal")) {
    const min = Number(reader.take("number literal").image);
    reader.take("..");
    const max = Number(reader.take("number literal").image);
    bounds = { min, max };
  }
  const unit = reader.accept("unit") ? reader.string() : undefined;
  return { kind: "number", ...bounds, ...(unit !== undefined ? { unit } : {}) };
}

export function typeRef(reader: Reader): TypeRef {
  if (reader.accept("set")) {
    reader.take("of");
    return { kind: "set", of: reader.name() };
  }
  if (reader.accept("number")) return { kind: "number" };
  if (reader.at("boolean", "text")) return { kind: scalar(reader) };
  const name = reader.name();
  return { kind: "named", name, optional: !!reader.accept("?") };
}

export function entityDecl(reader: Reader): TopDecl {
  const kw = reader.take("entity");
  const name = reader.name();
  const properties: Property[] = [];
  reader.take("{");
  while (reader.at("name")) properties.push(property(reader));
  const close = reader.take("}");
  return {
    kind: "entity",
    decl: { name, properties, span: reader.span(kw, close) },
  };
}

function property(reader: Reader): Property {
  const name = reader.take("name");
  reader.take(":");
  const type = typeRef(reader);
  const initial = reader.accept("=") ? expression(reader).expr : undefined;
  return reader.comments.mark(
    { name: name.image, type, ...(initial ? { default: initial } : {}) },
    name,
  );
}
