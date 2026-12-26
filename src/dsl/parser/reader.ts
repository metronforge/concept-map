import type { Expr, Span } from "../ast.js";
import { placeExpression } from "../ast/position.js";
import { DslSyntaxError } from "../errors.js";
import { CommentCollector } from "./comments.js";
import { endToken, unquote, type Token } from "./tokens.js";

export class UnexpectedToken extends Error {
  constructor(readonly token: Token) {
    super();
  }
}

export interface Node {
  readonly expr: Expr;
  readonly start: number;
  readonly end: number;
}

export class Reader {
  private index = 0;
  private readonly end: Token;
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

  at(...kinds: string[]): boolean {
    return kinds.includes(this.peek().kind);
  }

  take(...kinds: string[]): Token {
    const token = this.peek();
    if (!kinds.includes(token.kind)) throw new UnexpectedToken(token);
    if (
      token.kind === "number literal" &&
      !Number.isFinite(Number(token.image))
    )
      throw new DslSyntaxError("number is too large", this.span(token));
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

  span(token: Token, close?: Token, first = token): Span {
    return this.comments.mark(
      {
        file: this.file,
        line: token.startLine,
        column: token.startColumn,
      },
      first,
      close,
    );
  }

  node(expr: (text: string) => Expr, start: number, end: number): Node {
    const { file, source } = this;
    const tree = expr(source.slice(start, end + 1));
    return {
      expr: placeExpression(tree, { file, source, offset: start }),
      start,
      end,
    };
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
      );
  }
}
