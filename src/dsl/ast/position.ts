import type { Expr } from "./expressions.js";
import type { Span } from "./presentation.js";

interface Place {
  readonly file: string;
  readonly source: string;
  readonly offset: number;
}

/** Kept beside the tree, so that the JSON of a program does not change. */
const places = new WeakMap<Expr, Place>();

export function placeExpression(expr: Expr, place: Place): Expr {
  places.set(expr, place);
  return expr;
}

/** Where an expression starts; undefined for a tree that was not parsed here. */
export function expressionSpan(expr: Expr): Span | undefined {
  const place = places.get(expr);
  if (!place) return undefined;
  const before = place.source.slice(0, place.offset).split("\n");
  return {
    file: place.file,
    line: before.length,
    column: before[before.length - 1]!.length + 1,
  };
}
