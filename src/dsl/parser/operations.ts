import type { Assignment, Expr, Outcome, Param } from "../ast.js";
import { typeRef, type TopDecl } from "./declarations.js";
import { condition, expression } from "./expressions.js";
import { assignment } from "./operands.js";
import type { Reader } from "./reader.js";
import type { Token } from "./tokens.js";

function param(reader: Reader): Param {
  const name = reader.name();
  reader.take(":");
  return { name, type: typeRef(reader) };
}

function params(reader: Reader): Param[] {
  reader.take("(");
  const params = reader.at("name") ? reader.commaList(() => param(reader)) : [];
  reader.take(")");
  return params;
}

export function defineDecl(reader: Reader): TopDecl {
  const kw = reader.take("define");
  const name = reader.name();
  const arguments_ = params(reader);
  reader.take("=");
  const body = expression(reader).expr;
  return {
    kind: "define",
    decl: {
      name,
      params: arguments_,
      body,
      span: reader.comments.condition(reader.span(kw), body),
    },
  };
}

export function ruleDecl(reader: Reader): TopDecl {
  const kw = reader.take("name");
  const name = reader.name();
  reader.take("=");
  const body = expression(reader).expr;
  const span = reader.comments.condition(reader.span(kw), body);
  return { kind: "rule", decl: { name, body, span } };
}

const operationClauses = ["requires", "effect", "outcome"] as const;

function effectBlock(
  reader: Reader,
  nextClauses: readonly string[],
): Assignment[] {
  reader.take("effect");
  const effects = [assignment(reader, ":=")];
  while (reader.at("name")) {
    reader.clauseStarts(nextClauses);
    effects.push(assignment(reader, ":="));
  }
  return effects;
}

function outcome(reader: Reader): Outcome {
  const kw = reader.take("outcome");
  const name = reader.name();
  const when = reader.accept("when") ? expression(reader).expr : undefined;
  const effects: Assignment[] = [];
  let close: Token | undefined;
  if (reader.accept("{")) {
    while (reader.at("effect"))
      effects.push(...effectBlock(reader, ["effect"]));
    close = reader.take("}");
  }
  const decl = reader.comments.mark(
    { name, ...(when ? { when } : {}), effects },
    kw,
    close,
  );
  return when ? reader.comments.condition(decl, when) : decl;
}

export function opDecl(reader: Reader): TopDecl {
  const kw = reader.take("op");
  const name = reader.name();
  const arguments_ = params(reader);
  const performer = reader.accept("by") ? param(reader) : undefined;
  const details = reader.accept("details") ? reader.string() : undefined;
  const { close, ...body } = operationBody(reader);
  return {
    kind: "op",
    decl: {
      name,
      params: arguments_,
      ...(performer ? { performer } : {}),
      ...(details !== undefined ? { details } : {}),
      ...body,
      span: reader.span(kw, close),
    },
  };
}

function operationBody(reader: Reader) {
  const requires: Expr[] = [];
  const effects: Assignment[] = [];
  const outcomes: Outcome[] = [];
  let close: Token | undefined;
  if (reader.accept("{")) {
    while (reader.at(...operationClauses)) {
      const kw = reader.accept("requires");
      if (kw) requires.push(condition(reader, kw));
      else if (reader.at("effect"))
        effects.push(...effectBlock(reader, operationClauses));
      else outcomes.push(outcome(reader));
    }
    close = reader.take("}");
  }
  return { requires, effects, outcomes, close };
}
