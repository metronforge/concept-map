import type { UnsupportedHint } from "../layout/types.js";
import type { PlaceDecl, Span } from "./ast.js";

export interface HintWarning {
  readonly path: string;
  readonly message: string;
  readonly span?: Span;
}

const placeText = ({ subject, relation, reference }: PlaceDecl) =>
  `place ${subject} ${relation} ${reference}`;

function placeAt(path: string, places: readonly PlaceDecl[]) {
  const index = /^layout\.hints\[(\d+)\]$/.exec(path)?.[1];
  return index === undefined ? undefined : places[Number(index)];
}

function why(hint: UnsupportedHint, places: readonly PlaceDecl[]) {
  if (hint.reason === "contradiction") {
    const conflicts =
      hint.conflicts?.filter((path) => path !== hint.path) ?? [];
    const names = conflicts.map((path) => {
      const place = placeAt(path, places);
      return place
        ? `${place.span.file}:${place.span.line}:${place.span.column} (${placeText(place)})`
        : path;
    });
    return names.length
      ? `it contradicts ${names.join(", ")}`
      : "it contradicts the placement constraints";
  }
  if (hint.message === "rerouting would add crossings")
    return "it would add crossings";
  return (
    hint.message ??
    (hint.reason === "undecided"
      ? "layout could not find a drawing that follows it"
      : "this layout does not support it")
  );
}

export function hintWarnings(
  emit: (warning: HintWarning) => void,
  places: readonly PlaceDecl[] = [],
) {
  return (hints: readonly UnsupportedHint[]) => {
    for (const hint of hints) {
      const place = placeAt(hint.path, places);
      const name = place ? placeText(place) : `${hint.kind} hint`;
      emit({
        path: hint.path,
        span: place?.span,
        message: `${name} is not followed: ${why(hint, places)}`,
      });
    }
  };
}

export function warningLine(file: string, warning: HintWarning) {
  const { span, path, message } = warning;
  const at = span
    ? `${span.file}:${span.line}:${span.column}`
    : `${file}:${path}`;
  return `warning  ${at}: ${message}`;
}
