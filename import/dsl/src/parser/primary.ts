import { EmbeddedActionsParser, type IToken, type TokenType } from "chevrotain";
import { DslSyntaxError } from "../errors.js";
import type { Expr, Span } from "../ast.js";
import { CommentCollector } from "./comments.js";
import * as T from "./tokens.js";

/** An expression together with the source offsets it covers. */
export interface Node {
  readonly expr: Expr;
  readonly start: number;
  readonly end: number;
}

// The rule groups share one Chevrotain parser. Recursive calls to expr are
// resolved when the complete grammar is recorded in CmpParser.
export abstract class PrimaryRules extends EmbeddedActionsParser {
  protected abstract expr: () => Node;
  source = "";
  file = "";
  comments = new CommentCollector();

  constructor() {
    super(T.allTokens, { maxLookahead: 3 });
  }

  protected span(token: IToken, close?: IToken, first = token): Span {
    const span = {
      file: this.file,
      line: token.startLine ?? 0,
      column: token.startColumn ?? 0,
    };
    return this.comments.mark(span, first, close);
  }

  protected node(
    expr: (text: string) => Expr,
    start: number,
    end: number,
  ): Node {
    return { expr: expr(this.source.slice(start, end + 1)), start, end };
  }

  // Reserve { field: Type } in value declarations and { field = expr } in expressions.
  protected rejectComposite(separator: TokenType): void {
    const open = this.LA(1);
    if (open.tokenType !== T.LCurly || this.LA(2).tokenType !== T.Identifier)
      return;
    if (this.LA(3).tokenType === separator) {
      throw new DslSyntaxError(
        "composite values are not supported yet",
        this.span(open),
      );
    }
  }

  protected primary = this.RULE("primary", (): Node => {
    return this.OR([
      {
        ALT: () => {
          const t = this.CONSUME(T.NumberLit);
          return this.ACTION(() =>
            this.leaf(t, (text) => ({
              kind: "number",
              value: Number(t.image),
              text,
            })),
          );
        },
      },
      {
        ALT: () => {
          const t = this.CONSUME(T.StringLit);
          return this.ACTION(() =>
            this.leaf(t, (text) => ({
              kind: "string",
              value: T.unquote(t.image),
              text,
            })),
          );
        },
      },
      {
        ALT: () => {
          const t = this.CONSUME(T.True);
          return this.ACTION(() =>
            this.leaf(t, (text) => ({ kind: "boolean", value: true, text })),
          );
        },
      },
      {
        ALT: () => {
          const t = this.CONSUME(T.False);
          return this.ACTION(() =>
            this.leaf(t, (text) => ({ kind: "boolean", value: false, text })),
          );
        },
      },
      {
        ALT: () => {
          const t = this.CONSUME(T.None);
          return this.ACTION(() =>
            this.leaf(t, (text) => ({ kind: "none", text })),
          );
        },
      },
      { ALT: () => this.setLiteral() },
      { ALT: () => this.group() },
      { ALT: () => this.nameOrCall() },
    ]);
  });

  private setLiteral(): Node {
    this.ACTION(() => this.rejectComposite(T.Equals));
    const open = this.CONSUME(T.LCurly);
    const items: Expr[] = [];
    this.OPTION(() => {
      const first = this.SUBRULE1(this.expr);
      this.ACTION(() => items.push(first.expr));
      this.MANY(() => {
        this.CONSUME(T.Comma);
        const next = this.SUBRULE2(this.expr);
        this.ACTION(() => items.push(next.expr));
      });
    });
    const close = this.CONSUME(T.RCurly);
    return this.ACTION(() =>
      this.node(
        (text) => ({ kind: "set", items, text }),
        open.startOffset,
        close.startOffset,
      ),
    );
  }

  private group(): Node {
    this.CONSUME(T.LParen);
    const inner = this.SUBRULE3(this.expr);
    this.CONSUME(T.RParen);
    return inner;
  }

  private nameOrCall(): Node {
    const name = this.CONSUME(T.Identifier);
    let call: { args: Expr[]; end: number } | undefined;
    this.OPTION2(() => {
      this.CONSUME2(T.LParen);
      const args: Expr[] = [];
      this.OPTION3(() => {
        const first = this.SUBRULE4(this.expr);
        this.ACTION(() => args.push(first.expr));
        this.MANY2(() => {
          this.CONSUME2(T.Comma);
          const next = this.SUBRULE5(this.expr);
          this.ACTION(() => args.push(next.expr));
        });
      });
      const close = this.CONSUME2(T.RParen);
      this.ACTION(() => (call = { args, end: close.startOffset }));
    });
    return this.ACTION(() =>
      call
        ? this.node(
            (text) => ({
              kind: "call",
              callee: name.image,
              args: call!.args,
              text,
            }),
            name.startOffset,
            call.end,
          )
        : this.leaf(name, (text) => ({ kind: "name", name: name.image, text })),
    );
  }

  private leaf(token: IToken, make: (text: string) => Expr): Node {
    return this.node(
      make,
      token.startOffset,
      token.endOffset ?? token.startOffset,
    );
  }
}
