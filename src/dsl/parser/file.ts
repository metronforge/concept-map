import type {
  DefineDecl,
  EntityDecl,
  FileAst,
  InstanceDecl,
  OpDecl,
  PlaceDecl,
  Relation,
  ScenarioDecl,
  UseDecl,
  ValueDecl,
} from "../ast.js";
import { entityDecl, valueDecl, type TopDecl } from "./declarations.js";
import { arrowDecl, iconDecl, lookDecl } from "./looks.js";
import { defineDecl, opDecl, ruleDecl } from "./operations.js";
import { Reader, UnexpectedToken } from "./reader.js";
import { scenarioDecl } from "./scenarios.js";
import { unquote } from "./tokens.js";

export function fileDeclarations(reader: Reader): TopDecl[] {
  const decls: TopDecl[] = [];
  while (!reader.at("end of file")) decls.push(declaration(reader));
  return decls;
}

const declarations = [
  "use",
  "value",
  "entity",
  "define",
  "op",
  "place",
  "scenario",
  "rule",
  "look",
  "icon",
  "arrow",
  "name",
] as const;

function declaration(reader: Reader): TopDecl {
  const token = reader.peek();
  switch (token.kind) {
    case "use":
      return useDecl(reader);
    case "value":
      return valueDecl(reader);
    case "entity":
      return entityDecl(reader);
    case "define":
      return defineDecl(reader);
    case "op":
      return opDecl(reader);
    case "place":
      return placeDecl(reader);
    case "scenario":
      return scenarioDecl(reader);
    case "name":
      return namedDeclaration(reader);
    default:
      throw new UnexpectedToken(token, declarations);
  }
}

/** What follows the name in a declaration that starts with a contextual word. */
const afterName = new Map([
  ["rule", ["="]],
  ["look", ["name"]],
  ["icon", ["string literal"]],
  ["arrow", ["string literal", "outcome"]],
]);

function namedDeclaration(reader: Reader): TopDecl {
  const first = reader.peek();
  const second = reader.peek(1).kind;
  const third = reader.peek(2).kind;
  if (second === ":") return instanceDecl(reader);
  if (afterName.get(first.image)?.includes(third)) reader.rejectReserved();
  if (second === "name") {
    if (first.image === "rule") return ruleDecl(reader);
    if (first.image === "look") return lookDecl(reader);
    if (first.image === "icon") {
      if (third === "string literal") return iconDecl(reader);
      throw new UnexpectedToken(first, ["string literal"]);
    }
    if (first.image === "arrow") {
      if (third === "string literal" || third === "outcome")
        return arrowDecl(reader);
      throw new UnexpectedToken(first, ["string literal", "outcome"]);
    }
  }
  throw new UnexpectedToken(first, declarations);
}

function useDecl(reader: Reader): TopDecl {
  const kw = reader.take("use");
  return {
    kind: "use",
    decl: { path: reader.string(), span: reader.span(kw) },
  };
}

function instanceDecl(reader: Reader): TopDecl {
  const name = reader.take("name");
  reader.take(":");
  const type = reader.name();
  const label = reader.accept("string literal");
  return {
    kind: "instance",
    decl: {
      name: name.image,
      type,
      ...(label ? { label: unquote(label.image) } : {}),
      span: reader.span(name),
    },
  };
}

function placeDecl(reader: Reader): TopDecl {
  const kw = reader.take("place");
  const subject = reader.name();
  const relation = reader.take("right-of", "left-of", "above", "below")
    .image as Relation;
  const reference = reader.name();
  return {
    kind: "place",
    decl: { subject, relation, reference, span: reader.span(kw) },
  };
}

export function collect(file: string, decls: TopDecl[]): FileAst {
  const ast: MutableFile = {
    file,
    uses: [] as UseDecl[],
    values: [] as ValueDecl[],
    entities: [] as EntityDecl[],
    defines: [] as DefineDecl[],
    ops: [] as OpDecl[],
    instances: [] as InstanceDecl[],
    places: [] as PlaceDecl[],
    scenarios: [] as ScenarioDecl[],
  };
  for (const d of decls) {
    if (d.kind === "look") (ast.looks ??= []).push(d.decl);
    else if (d.kind === "icon") (ast.icons ??= []).push(d.decl);
    else if (d.kind === "arrow") (ast.arrows ??= []).push(d.decl);
    else if (d.kind === "rule") (ast.rules ??= []).push(d.decl);
    else collectDeclaration(ast, d);
  }
  return ast;
}

type MutableFile = {
  -readonly [K in keyof FileAst]: NonNullable<
    FileAst[K]
  > extends readonly (infer T)[]
    ? T[]
    : FileAst[K];
};

function collectDeclaration(
  ast: MutableFile,
  d: Exclude<TopDecl, { kind: "look" | "icon" | "arrow" | "rule" }>,
): void {
  switch (d.kind) {
    case "use":
      ast.uses.push(d.decl);
      break;
    case "value":
      ast.values.push(d.decl);
      break;
    case "entity":
      ast.entities.push(d.decl);
      break;
    case "define":
      ast.defines.push(d.decl);
      break;
    case "op":
      ast.ops.push(d.decl);
      break;
    case "instance":
      ast.instances.push(d.decl);
      break;
    case "place":
      ast.places.push(d.decl);
      break;
    case "scenario":
      ast.scenarios.push(d.decl);
      break;
  }
}
