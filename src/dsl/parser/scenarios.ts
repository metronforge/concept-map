import type {
  Assignment,
  EndDecl,
  Expr,
  ScenarioDecl,
  ShowPath,
} from "../ast.js";
import type { TopDecl } from "./declarations.js";
import { expression } from "./expressions.js";
import { assignment, path } from "./operands.js";
import type { Reader } from "./reader.js";
import { scenarioItems } from "./scenario-items.js";

export function scenarioDecl(reader: Reader): TopDecl {
  const kw = reader.take("scenario");
  const name = reader.string();
  const ends: EndDecl[] = [];
  reader.take("{");
  const viewToken = reader.peek();
  const view = viewClause(reader);
  const showToken = reader.peek();
  const show = showClause(reader);
  const start = startBlock(reader);
  const items = scenarioItems(reader);
  while (reader.at("end")) ends.push(endDecl(reader));
  const close = reader.take("}");
  const decl = {
    name,
    ...view,
    ...(show !== undefined
      ? { show: reader.comments.mark(show, showToken) }
      : {}),
    start,
    items,
    ends,
    span: reader.span(kw, close),
  };
  if (view.view) reader.comments.mark(decl, viewToken);
  return { kind: "scenario", decl };
}

function viewClause(reader: Reader): Pick<ScenarioDecl, "view" | "viewOf"> {
  if (!reader.accept("view")) return {};
  const view = reader.name();
  const viewOf: string[] = [];
  while (reader.at("name") && !startsShow(reader)) {
    reader.clauseStarts(["show", "start", "step", "parallel", "repeat", "end"]);
    viewOf.push(reader.name());
  }
  return { view, ...(viewOf.length ? { viewOf } : {}) };
}

function startsShow(reader: Reader): boolean {
  return (
    reader.peek().image === "show" &&
    (reader.peek(1).kind === "none" ||
      (reader.peek(1).kind === "name" && reader.peek(2).kind === "."))
  );
}

function showClause(reader: Reader): ShowPath[] | undefined {
  reader.consider("show");
  if (reader.peek().image !== "show") return undefined;
  reader.take("name");
  return reader.accept("none") ? [] : reader.commaList(() => path(reader));
}

function startBlock(reader: Reader): Assignment[] {
  const start: Assignment[] = [];
  const kw = reader.accept("start");
  if (!kw) return start;
  reader.take("{");
  while (reader.at("name")) start.push(assignment(reader, "="));
  return reader.comments.mark(start, kw, reader.take("}"));
}

function endDecl(reader: Reader): EndDecl {
  const kw = reader.take("end");
  const label = reader.string();
  const conditions: Expr[] = [];
  reader.take("{");
  while (!reader.at("}")) {
    const first = reader.peek();
    conditions.push(reader.comments.mark(expression(reader).expr, first));
  }
  return { label, conditions, span: reader.span(kw, reader.take("}")) };
}
