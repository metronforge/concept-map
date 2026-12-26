import type { FileAst } from "./ast.js";
import { DslSyntaxError } from "./errors.js";
import type { ErrorCode } from "./error-codes.js";
import { suggest } from "./suggestions.js";
import { collect, fileDeclarations } from "./parser/file.js";
import { Reader, UnexpectedToken } from "./parser/reader.js";
import { isReserved, lex, type Token } from "./parser/tokens.js";

function acceptsName(reader: Reader): boolean {
  try {
    fileDeclarations(reader);
    return true;
  } catch (error) {
    if (error instanceof UnexpectedToken)
      return error.token.kind === "end of file";
    throw error;
  }
}

/** On failure, ask the grammar whether an identifier would fit in this position. */
function reservedName(
  reader: Reader,
  tokens: readonly Token[],
  unexpected: Token,
): Token | undefined {
  const at = tokens.indexOf(unexpected);
  for (const index of [at, at - 1]) {
    const word = tokens[index];
    if (!word || !isReserved(word)) continue;
    // An operator that was already consumed is usually followed by a missing operand.
    if (
      index < at &&
      ["and", "or", "in", "not"].includes(word.kind) &&
      ![":", ".", "=", ":="].includes(unexpected.kind)
    )
      continue;
    const end = tokens[at + 1]?.kind === ":" ? at + 2 : at + 1;
    const prefix = tokens.slice(0, end);
    prefix[index] = { ...word, kind: "name" };
    if (acceptsName(new Reader(reader.source, reader.file, prefix)))
      return word;
  }
}

function point(file: string, line: number, column: number) {
  return { file, line, column };
}

function syntaxError(
  file: string,
  token: Token,
  message: string,
  code: ErrorCode,
  fix?: string,
): DslSyntaxError {
  const start = point(file, token.startLine, token.startColumn);
  const end =
    token.kind === "end of file"
      ? undefined
      : point(file, token.startLine, token.startColumn + token.image.length);
  return new DslSyntaxError(message, start, { code, fix, end });
}

function expectedText(expected: readonly string[]): string {
  if (!expected.length || expected.length > 3) return "";
  const named = expected.map((kind) =>
    ["name", "number literal", "string literal", "end of file"].includes(kind)
      ? kind
      : JSON.stringify(kind),
  );
  return `, expected ${named.join(" or ")}`;
}

function unexpected(
  reader: Reader,
  tokens: readonly Token[],
  error: UnexpectedToken,
): DslSyntaxError {
  const { file } = reader;
  const word = reservedName(reader, tokens, error.token);
  const token = word ?? error.token;
  const found =
    token.kind === "end of file" ? "end of file" : '"' + token.image + '"';
  if (word)
    return syntaxError(
      file,
      token,
      found + " is a reserved word",
      "reserved-word",
      "choose another name",
    );
  const currentFix = suggest(
    token.image,
    error.expected.filter(
      (kind) => /^[a-z][a-z-]+$/.test(kind) && kind !== "name",
    ),
  );
  const previous = error.previousClause;
  const fix =
    currentFix ??
    (previous && suggest(previous.token.image, previous.expected));
  return syntaxError(
    file,
    token,
    "unexpected " + found + expectedText(error.expected),
    "unexpected-token",
    fix,
  );
}

/** Parses one .cmp source text. Throws DslSyntaxError on the first problem.
 * @beta
 * @experimental
 */
export function parse(source: string, file = "<input>"): FileAst {
  const { tokens, comments, error } = lex(source);
  if (error)
    throw syntaxError(
      file,
      error,
      'unexpected character "' + error.image + '"',
      "unexpected-character",
    );
  const reader = new Reader(source, file, tokens);
  try {
    const ast = collect(file, fileDeclarations(reader));
    reader.comments.attach(ast, tokens, comments);
    return ast;
  } catch (error) {
    if (!(error instanceof UnexpectedToken)) throw error;
    throw unexpected(reader, tokens, error);
  }
}
