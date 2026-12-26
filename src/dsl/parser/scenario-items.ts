import type { Lane, ScenarioItem, Step } from "../ast.js";
import { expression } from "./expressions.js";
import { argumentsUntilClose } from "./primary.js";
import type { Reader } from "./reader.js";
import { unquote, type Token } from "./tokens.js";

export function scenarioItems(reader: Reader): ScenarioItem[] {
  const items: ScenarioItem[] = [];
  while (reader.at("step", "parallel", "repeat"))
    items.push(scenarioItem(reader));
  return items;
}

function scenarioItem(reader: Reader): ScenarioItem {
  if (reader.at("step")) return step(reader);
  if (reader.at("parallel")) return parallel(reader);
  return repeat(reader);
}

function step(reader: Reader): Step {
  const kw = reader.take("step");
  const label = reader.string();
  reader.take(":");
  const op = reader.name();
  reader.take("(");
  const args = argumentsUntilClose(reader, expression);
  reader.take(")");
  const tokens: Token[] = [];
  const attributes = stepAttributes(reader, tokens);
  const span = reader.span(kw);
  reader.comments.step(span, tokens);
  return { kind: "step", label, op, args, ...attributes, span };
}

function stepAttributes(
  reader: Reader,
  tokens: Token[],
): Pick<Step, "by" | "outcome" | "actual" | "note" | "after"> {
  const by = stepAttribute(reader, tokens, "by", "name");
  const outcome = stepAttribute(reader, tokens, "outcome", "name");
  const actual = stepAttribute(reader, tokens, "actual", "string literal");
  const note = stepAttribute(reader, tokens, "note", "string literal");
  const after = reader.accept("after");
  if (after) tokens.push(after);
  return {
    ...(by !== undefined ? { by } : {}),
    ...(outcome !== undefined ? { outcome } : {}),
    ...(actual !== undefined ? { actual } : {}),
    ...(note !== undefined ? { note } : {}),
    ...(after ? { after: reader.commaList(() => reader.string()) } : {}),
  };
}

function stepAttribute(
  reader: Reader,
  tokens: Token[],
  word: string,
  kind: "name" | "string literal",
): string | undefined {
  const token = reader.accept(word);
  if (!token) return undefined;
  tokens.push(token);
  const value = reader.take(kind);
  return kind === "name" ? value.image : unquote(value.image);
}

function parallel(reader: Reader): ScenarioItem {
  const kw = reader.take("parallel");
  reader.take("{");
  const lanes = [lane(reader)];
  while (reader.at("lane")) lanes.push(lane(reader));
  return { kind: "parallel", lanes, span: reader.span(kw, reader.take("}")) };
}

function lane(reader: Reader): Lane {
  const kw = reader.take("lane");
  const actor = reader.name();
  reader.take("{");
  const items = scenarioItems(reader);
  return { actor, items, span: reader.span(kw, reader.take("}")) };
}

function repeat(reader: Reader): ScenarioItem {
  const kw = reader.take("repeat");
  const times = Number(reader.take("number literal").image);
  reader.take("{");
  const items = scenarioItems(reader);
  return {
    kind: "repeat",
    times,
    items,
    span: reader.span(kw, reader.take("}")),
  };
}
