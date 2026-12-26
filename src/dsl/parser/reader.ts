import type { Expr, Span } from "../ast.js";
import { placeExpression } from "../ast/position.js";
import { DslSyntaxError } from "../errors.js";
import { compose } from "../print/expressions.js";
import { CommentCollector } from "./comments.js";
import { endToken, isReserved, unquote, type Token } from "./tokens.js";

interface ClauseLead {
  readonly token: Token;
  readonly expected: readonly string[];
}

export class UnexpectedToken extends Error {
  constructor(
    readonly token: Token,
    readonly expected: readonly string[] = [],
    readonly previousClause?: ClauseLead,
  ) {
    super();
  }
}

export interface Node {
  readonly expr: Expr;
  readonly start: number;
}

export class Reader {
  private index = 0;
  private readonly end: Token;
  private seen?: Token;
  private choices = new Set<string>();
  private clause?: ClauseLead;
  private previousClause?: ClauseLead;
  readonly comments = new CommentCollector();

  constructor(
    readonly source: string,
    readonly file: string,
    private readonly tokens: readonly Token[],
  ) {
    this.end = endToken(tokens);
  }

  peek(ahead = 0): Token {
    return this.tokens[this.index + ahead] ?? this.end;
  }

  consider(...kinds: string[]): void {
    const token = this.peek();
    if (this.seen !== token) {
      this.seen = token;
      this.choices = new Set();
    }
    for (const kind of kinds) this.choices.add(kind);
  }

  at(...kinds: string[]): boolean {
    this.consider(...kinds);
    return kinds.includes(this.peek().kind);
  }

  /** A name here can be consumed by the preceding clause's variable-length part. */
  clauseStarts(expected: readonly string[]): void {
    const token = this.peek();
    if (token.kind === "name" && this.peek(-1).endLine < token.startLine)
      this.clause = { token, expected };
  }

  take(...kinds: string[]): Token {
    const token = this.peek();
    if (!this.at(...kinds))
      throw new UnexpectedToken(token, [...this.choices], this.previousClause);
    if (
      token.kind === "number literal" &&
      !Number.isFinite(Number(token.image))
    )
      throw new DslSyntaxError("number is too large", this.span(token), {
        code: "number-too-large",
        end: this.tokenEnd(token),
      });
    this.previousClause =
      this.clause?.token === token ? this.clause : undefined;
    this.index++;
    return token;
  }

  accept(kind: string): Token | undefined {
    return this.at(kind) ? this.take(kind) : undefined;
  }

  name(): string {
    return this.take("name").image;
  }

  string(): string {
    return unquote(this.take("string literal").image);
  }

  commaList<T>(item: () => T): T[] {
    const items = [item()];
    while (this.accept(",")) items.push(item());
    return items;
  }

  /** A position that prints no comments, so it must not collect any. */
  place(token: Token): Span {
    return {
      file: this.file,
      line: token.startLine,
      column: token.startColumn,
    };
  }

  span(token: Token, close?: Token, first = token): Span {
    return this.comments.mark(this.place(token), first, close);
  }

  /** Its text is what the formatter prints, so the layout cannot change it. */
  node(expr: (text: string) => Expr, start: number): Node {
    const { file, source } = this;
    const tree = expr(compose(expr(""), (part) => part.text));
    return {
      expr: placeExpression(tree, { file, source, offset: start }),
      start,
    };
  }

  private tokenEnd(token: Token): Span {
    return {
      file: this.file,
      line: token.startLine,
      column: token.startColumn + token.image.length,
    };
  }

  /** After a contextual word, a reserved word on the same line is a wrong name. */
  rejectReserved(): void {
    const word = this.peek(1);
    if (isReserved(word) && word.startLine === this.peek().endLine)
      throw new DslSyntaxError(
        `"${word.image}" is a reserved word`,
        this.span(word),
        {
          code: "reserved-word",
          fix: "choose another name",
          end: this.tokenEnd(word),
        },
      );
  }

  rejectComposite(separator: ":" | "="): void {
    const open = this.peek();
    if (
      open.kind === "{" &&
      this.peek(1).kind === "name" &&
      this.peek(2).kind === separator
    )
      throw new DslSyntaxError(
        "composite values are not supported yet",
        this.span(open),
        { code: "unsupported-syntax", end: this.tokenEnd(open) },
      );
  }
}
