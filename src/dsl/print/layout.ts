import { position } from "../parser/comments.js";

function trailing(comments: string[] = []): string {
  return comments.length ? " " + comments.join("\n") : "";
}

export function line(key: object, text: string): string {
  const at = position(key);
  return at ? [...at.before, text + trailing(at.after)].join("\n") : text;
}

export function stepLines(
  key: object,
  header: string,
  attributes: string[],
  indent: number,
): string {
  const at = position(key);
  const lines = [...(at?.before ?? [])];
  let current = header;
  let previous = at;
  for (const [index, text] of attributes.entries()) {
    const next = at?.attributes?.[index];
    const combined = current + " " + text;
    if (
      previous?.after.length ||
      next?.before.length ||
      indent + [...combined].length > 100
    ) {
      lines.push(current + trailing(previous?.after));
      for (const comment of next?.before ?? []) lines.push("  " + comment);
      current = "  " + text;
    } else current = combined;
    previous = next;
  }
  lines.push(current + trailing(previous?.after));
  return lines.join("\n");
}

export function block(
  key: object,
  header: string,
  body: string[],
  optional = false,
): string {
  const at = position(key);
  const close = at?.close;
  if (optional && !body.length && !close) return line(key, header);
  if (close) body.push(...close.before);
  const suffix = trailing(close?.after);
  if (!body.length && !at?.after.length)
    return line(key, header + " {}") + suffix;
  const content = body.length
    ? body.join("\n").replace(/^/gm, "  ") + "\n"
    : "";
  return line(key, header + " {") + "\n" + content + "}" + suffix;
}
