import type { Span } from "../ast.js";

type Field = "op" | "by" | "outcome";

interface Location {
  readonly start: Span;
  readonly end: Span;
}

const locations = new WeakMap<Span, ReadonlyMap<Field, Location>>();

export function placeStep(
  span: Span,
  fields: ReadonlyMap<Field, Location>,
): void {
  locations.set(span, fields);
}

export function stepPosition(span: Span, field: Field) {
  const place = locations.get(span)?.get(field);
  return { start: place?.start ?? span, end: place?.end };
}
