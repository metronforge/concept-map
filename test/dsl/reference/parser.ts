import { EOF, type IToken } from "chevrotain";
import type { FileAst } from "../../../src/dsl/ast.js";
import { DslSyntaxError } from "../../../src/dsl/errors.js";
import { CommentCollector } from "./parser/comments.js";
import { CmpParser, collect } from "./parser/file.js";
import {
  And,
  AssignOp,
  Colon,
  Dot,
  Equals,
  Identifier,
  In,
  keywords,
  lexer,
  Not,
  Or,
} from "./parser/tokens.js";

const parser = new CmpParser();

/** On failure, ask the grammar whether an identifier would fit in this position. */
function reservedName(
  tokens: readonly IToken[],
  unexpected: IToken,
): IToken | undefined {
  const at = tokens.indexOf(unexpected);
  // The parser may already have consumed a keyword, e.g. `place: Thing` fails at ":".
  for (const index of [at, at - 1]) {
    const word = tokens[index];
    if (!word || !keywords.includes(word.tokenType)) continue;
    // After a consumed operator, keep missing-operand errors unless the
    // punctuation indicates a declaration, path or assignment.
    if (index < at && [And, Or, In, Not].includes(word.tokenType)) {
      if (![Colon, Dot, Equals, AssignOp].includes(unexpected.tokenType))
        continue;
    }

    // Reaching the end of this prefix means the name was accepted, even if
    // the rest of the declaration still needs more tokens.
    const end = tokens[at + 1]?.tokenType === Colon ? at + 2 : at + 1;
    const prefix = tokens.slice(0, end);
    prefix[index] = {
      ...word,
      tokenType: Identifier,
      tokenTypeIdx: Identifier.tokenTypeIdx!,
    };
    parser.input = prefix;
    parser.file_();
    const error = parser.errors[0];
    if (!error || error.token.tokenType === EOF) return word;
  }
}

/** Where a parse error is reported; at the end of the file, just after the last token. */
function errorPosition(
  t: IToken,
  tokens: readonly IToken[],
): { line: number; column: number } {
  if ((t.startLine ?? -1) > 0)
    return { line: t.startLine!, column: t.startColumn ?? 1 };
  const last = tokens[tokens.length - 1];
  if (!last) return { line: 1, column: 1 };
  return {
    line: last.endLine ?? last.startLine ?? 1,
    column: (last.endColumn ?? last.startColumn ?? 0) + 1,
  };
}

/** Parses one .cmp source text. Throws DslSyntaxError on the first problem.
 * @beta
 * @experimental
 */
export function parse(source: string, file = "<input>"): FileAst {
  const lexed = lexer.tokenize(source);
  const lexError = lexed.errors[0];
  if (lexError) {
    throw new DslSyntaxError(
      `unexpected character "${source[lexError.offset]}"`,
      {
        file,
        line: lexError.line ?? 0,
        column: lexError.column ?? 0,
      },
    );
  }
  parser.source = source;
  parser.file = file;
  parser.comments = new CommentCollector();
  parser.input = lexed.tokens;
  const decls = parser.file_();
  const parseError = parser.errors[0];
  if (parseError) {
    const word = reservedName(lexed.tokens, parseError.token);
    const t = word ?? parseError.token;
    const found =
      t.tokenType === undefined || t.image === ""
        ? "end of file"
        : `"${t.image}"`;
    const message = word
      ? `${found} is a reserved word; choose another name`
      : `unexpected ${found}`;
    throw new DslSyntaxError(message, {
      file,
      ...errorPosition(t, lexed.tokens),
    });
  }
  const ast = collect(file, decls);
  parser.comments.attach(ast, lexed.tokens, lexed.groups.comments!);
  return ast;
}
