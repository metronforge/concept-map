import type { UnsupportedHint } from "../layout/types.js";
import type { PlaceDecl, Span } from "./ast.js";

export interface HintWarning {
  readonly path?: string;
  readonly message: string;
  readonly span?: Span;
}

const placeText = ({ subject, relation, reference }: PlaceDecl) =>
  `place ${subject} ${relation} ${reference}`;

function placeAt(path: string, places: readonly PlaceDecl[]) {
  const index = /^layout\.hints\[(\d+)\]$/.exec(path)?.[1];
  return index === undefined ? undefined : places[Number(index)];
}

type NameOf = (id: string) => { readonly text: string };
const MOST = 4;
type Describe = (
  defects: NonNullable<UnsupportedHint["defects"]>,
  name: (id: string) => string,
) => string;

/** The arrows and boxes that layout found in the way of a hint. */
function involved({ conflicts = [] }: UnsupportedHint, nameOf: NameOf): string {
  const ids = conflicts.filter((id) => !/^(layout\.hints\[|lanes\.)/.test(id));
  if (!ids.length) return "";
  const names = ids.slice(0, MOST).map((id) => nameOf(id).text);
  const more = ids.length > MOST ? ` and ${ids.length - MOST} more` : "";
  return ` (${names.join(", ")}${more})`;
}

function why(
  hint: UnsupportedHint,
  places: readonly PlaceDecl[],
  nameOf: NameOf,
  describe?: Describe,
) {
  if (hint.reason === "contradiction") {
    const conflicts =
      hint.conflicts?.filter((path) => path !== hint.path) ?? [];
    const names = conflicts.map((path) => {
      const place = placeAt(path, places);
      return place
        ? `${place.span.file}:${place.span.line}:${place.span.column} (${placeText(place)})`
        : nameOf(path).text;
    });
    return names.length
      ? `it contradicts ${names.join(", ")}`
      : "it contradicts the placement constraints";
  }
  if (describe && hint.defects?.length)
    return describe(hint.defects, (id) => nameOf(id).text);
  const reason =
    hint.message === "rerouting would add crossings"
      ? "it would add crossings"
      : (hint.message ??
        (hint.reason === "undecided"
          ? "layout could not find a drawing that follows it"
          : "this layout does not support it"));
  return reason + involved(hint, nameOf);
}

/** `nameOf` turns the ids of arrows, boxes and lanes into the author's words. */
export function hintWarnings(
  emit: (warning: HintWarning) => void,
  places: readonly PlaceDecl[] = [],
  nameOf: NameOf = (text) => ({ text }),
  describe?: Describe,
) {
  return (hints: readonly UnsupportedHint[]) => {
    for (const hint of hints) {
      const place = placeAt(hint.path, places);
      const name = place ? placeText(place) : `${hint.kind} hint`;
      emit({
        path: hint.path,
        span: place?.span,
        message: `${name} is not followed: ${why(hint, places, nameOf, describe)}`,
      });
    }
  };
}

export function warningLine(file: string, warning: HintWarning) {
  const { span, path, message } = warning;
  const at = span
    ? `${span.file}:${span.line}:${span.column}`
    : path
      ? `${file}:${path}`
      : file;
  return `warning  ${at}: ${message}`;
}
