import { position, type Position } from "../parser/comments.js";
import { around, type Clause } from "./expressions.js";

const limit = 100;

const places = (at: Position | undefined) => [at, ...(at?.clauses ?? [])];

/** Characters, counted as code points. */
const width = (text: string) => [...text].length;

const indented = (text: string, by = 2) =>
  text.replace(/(^|\n)/g, "$1" + " ".repeat(by));

const clausesOf = (text: string | readonly Clause[]): readonly Clause[] =>
  typeof text === "string" ? [{ text }] : text;

/**
 * Text with the comments of the places it covers. The last comment of a line
 * can stand behind it. Behind that there is no room, so the others go above.
 */
function commented(
  covered: readonly (Position | undefined)[],
  text: string,
): string {
  const above: string[] = [];
  const inline: string[] = [];
  for (const place of covered) {
    (inline.length ? inline : above).push(...(place?.before ?? []));
    inline.push(...(place?.after ?? []));
  }
  const last = inline.pop();
  return [...above, ...inline, last ? `${text} ${last}` : text].join("\n");
}

/**
 * One line, or several for a condition over the limit: a break before each
 * operator that binds least, and before the `and`s of an `or` clause that is
 * still too long. Comments do not count, since no break makes them shorter.
 */
export function line(
  key: object,
  text: string | readonly Clause[],
  indent = 0,
): string {
  const parts = clausesOf(text);
  const at = places(position(key));
  const join = (from: number, to: number) =>
    parts
      .slice(from, to)
      .map((part) => part.text)
      .join(" ");
  if (parts.length === 1 || indent + width(join(0, parts.length)) <= limit)
    return commented(at, join(0, parts.length));
  const either = parts.some(({ joins }) => joins?.op === "or");
  const nested = (i: number) => either && parts[i]?.joins?.op === "and";
  const lines: string[] = [];
  for (let from = 0, to = 1; from < parts.length; from = to++) {
    while (nested(to)) to++;
    const by = from ? 2 : 0;
    if (indent + by + width(join(from, to)) <= limit)
      lines.push(indented(commented(at.slice(from, to), join(from, to)), by));
    else
      for (let i = from; i < to; i++)
        lines.push(
          indented(commented([at[i]], parts[i]!.text), i === from ? by : 4),
        );
  }
  return lines.join("\n");
}

export function stepLines(
  key: object,
  header: string,
  attributes: string[],
  indent: number,
): string {
  const at = position(key);
  const lines: string[] = [];
  let current = header;
  let covered = [at];
  const flush = () => {
    const text = commented(covered, current);
    lines.push(lines.length ? indented(text) : text);
  };
  for (const [index, text] of attributes.entries()) {
    const next = at?.clauses?.[index];
    const combined = `${lines.length ? "  " : ""}${current} ${text}`;
    if (
      covered.at(-1)?.after.length ||
      next?.before.length ||
      indent + width(combined) > limit
    ) {
      flush();
      current = text;
      covered = [next];
    } else {
      current += " " + text;
      covered.push(next);
    }
  }
  flush();
  return lines.join("\n");
}

export function block(
  key: object,
  header: string | readonly Clause[],
  body: string[],
  optional = false,
  indent = 0,
): string {
  const at = position(key);
  const close = at?.close;
  const opening = (tail: string) =>
    line(key, around("", clausesOf(header), tail), indent);
  if (optional && !body.length && !close) return opening("");
  if (close) body.push(...close.before);
  // Nothing but another block or a declaration follows a closing brace.
  const suffix = close?.after.length ? " " + close.after.join("\n") : "";
  if (!body.length && !places(at).some((place) => place?.after.length))
    return opening(" {}") + suffix;
  const content = body.length ? indented(body.join("\n")) + "\n" : "";
  return opening(" {") + "\n" + content + "}" + suffix;
}
