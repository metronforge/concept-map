const reserved = new Set([
  "use",
  "value",
  "entity",
  "define",
  "op",
  "by",
  "details",
  "requires",
  "effect",
  "outcome",
  "when",
  "scenario",
  "view",
  "start",
  "step",
  "parallel",
  "lane",
  "repeat",
  "end",
  "actual",
  "note",
  "after",
  "place",
  "and",
  "or",
  "not",
  "in",
  "number",
  "boolean",
  "text",
  "set",
  "of",
  "unit",
  "none",
  "true",
  "false",
  "above",
  "below",
  // No grammar rule uses these yet; later expressions will.
  "every",
  "some",
  "old",
  "implies",
  "if",
  "then",
  "else",
]);

export interface Token {
  readonly kind: string;
  readonly image: string;
  readonly startOffset: number;
  readonly endOffset: number;
  readonly startLine: number;
  readonly endLine: number;
  readonly startColumn: number;
  readonly endColumn: number;
  /** An empty line stands directly before this token. */
  readonly blank?: boolean;
}

export function isReserved(token: Token): boolean {
  return reserved.has(token.kind);
}

function kindOf(image: string, next: string | undefined): string {
  if (image.startsWith('"')) return "string literal";
  if (/^\d/.test(image)) return "number literal";
  const word = /^[A-Za-z_]/.test(image);
  if (!word || image === "left-of" || image === "right-of") return image;
  return reserved.has(image) && next !== "-" ? image : "name";
}

function tokenAt(
  kind: string,
  image: string,
  offset: number,
  line: number,
  column: number,
  blank?: boolean,
): Token {
  return {
    kind,
    image,
    startOffset: offset,
    endOffset: offset + image.length - 1,
    startLine: line,
    endLine: line,
    startColumn: column,
    endColumn: column + image.length - 1,
    blank,
  };
}

interface Lexed {
  tokens: Token[];
  comments: Token[];
  error?: Token;
}

export function lex(source: string): Lexed {
  const pattern =
    /\s+|\/\/[^\r\n]*|right-of|left-of|[A-Za-z_][A-Za-z0-9_]*|\d+(?:\.\d+)?|"(?:[^"\\\n]|\\.)*"|:=|==|!=|<=|>=|\.\.|[<>=.:,|?+*/(){}-]/y;
  const tokens: Token[] = [];
  const comments: Token[] = [];
  let column = 1;
  let line = 1;
  let blank = false;
  while (pattern.lastIndex < source.length) {
    const offset = pattern.lastIndex;
    const image = pattern.exec(source)?.[0];
    if (image === undefined)
      return {
        tokens,
        comments,
        error: tokenAt("invalid", source[offset]!, offset, line, column),
      };
    if (/^\s/.test(image)) {
      const lines = image.split(/\r\n|\n|\r/);
      blank = lines.length > 2;
      line += lines.length - 1;
      column = (lines.length === 1 ? column : 1) + lines.at(-1)!.length;
    } else {
      const kind = kindOf(image, source[pattern.lastIndex]);
      const token = tokenAt(kind, image, offset, line, column, blank);
      blank = false;
      if (image.startsWith("//")) comments.push(token);
      else tokens.push(token);
      column += image.length;
    }
  }
  return { tokens, comments };
}

export function endToken(tokens: readonly Token[]): Token {
  const last = tokens.at(-1);
  return tokenAt(
    "end of file",
    "",
    (last?.endOffset ?? -1) + 1,
    last?.endLine ?? 1,
    (last?.endColumn ?? 0) + 1,
  );
}

export function unquote(image: string): string {
  return image.slice(1, -1).replace(/\\(.)/g, "$1");
}
