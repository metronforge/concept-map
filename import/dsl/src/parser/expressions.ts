import type { Assignment, BinaryOp, Expr, Span } from "../ast.js";
import { PrimaryRules, type Node } from "./primary.js";
import * as T from "./tokens.js";

export abstract class ExpressionRules extends PrimaryRules {
  // ----- expressions (lowest precedence first) -----

  protected expr = this.RULE("expr", (): Node => this.SUBRULE(this.orExpr));

  private binary(op: BinaryOp, left: Node, right: Node): Node {
    return this.node(
      (text) => ({
        kind: "binary",
        op,
        left: left.expr,
        right: right.expr,
        text,
      }),
      left.start,
      right.end,
    );
  }

  private orExpr = this.RULE("orExpr", (): Node => {
    let left = this.SUBRULE1(this.andExpr);
    this.MANY(() => {
      this.CONSUME(T.Or);
      const right = this.SUBRULE2(this.andExpr);
      left = this.ACTION(() => this.binary("or", left, right));
    });
    return left;
  });

  private andExpr = this.RULE("andExpr", (): Node => {
    let left = this.SUBRULE1(this.notExpr);
    this.MANY(() => {
      this.CONSUME(T.And);
      const right = this.SUBRULE2(this.notExpr);
      left = this.ACTION(() => this.binary("and", left, right));
    });
    return left;
  });

  private notExpr = this.RULE("notExpr", (): Node => {
    return this.OR([
      {
        ALT: () => {
          const kw = this.CONSUME(T.Not);
          const operand = this.SUBRULE(this.notExpr);
          return this.ACTION(() =>
            this.node(
              (text) => ({
                kind: "unary",
                op: "not",
                operand: operand.expr,
                text,
              }),
              kw.startOffset,
              operand.end,
            ),
          );
        },
      },
      { ALT: () => this.SUBRULE(this.comparison) },
    ]);
  });

  private comparison = this.RULE("comparison", (): Node => {
    let left = this.SUBRULE1(this.additive);
    this.OPTION(() => {
      const op = this.OR([
        { ALT: () => this.CONSUME(T.EqEq) },
        { ALT: () => this.CONSUME(T.NotEq) },
        { ALT: () => this.CONSUME(T.LessEq) },
        { ALT: () => this.CONSUME(T.GreaterEq) },
        { ALT: () => this.CONSUME(T.Less) },
        { ALT: () => this.CONSUME(T.Greater) },
        { ALT: () => this.CONSUME(T.In) },
      ]);
      const right = this.SUBRULE2(this.additive);
      left = this.ACTION(() => this.binary(op.image as BinaryOp, left, right));
    });
    return left;
  });

  private additive = this.RULE("additive", (): Node => {
    let left = this.SUBRULE1(this.multiplicative);
    this.MANY(() => {
      const op = this.OR([
        { ALT: () => this.CONSUME(T.Plus) },
        { ALT: () => this.CONSUME(T.Minus) },
      ]);
      const right = this.SUBRULE2(this.multiplicative);
      left = this.ACTION(() => this.binary(op.image as BinaryOp, left, right));
    });
    return left;
  });

  private multiplicative = this.RULE("multiplicative", (): Node => {
    let left = this.SUBRULE1(this.unary);
    this.MANY(() => {
      const op = this.OR([
        { ALT: () => this.CONSUME(T.Star) },
        { ALT: () => this.CONSUME(T.Slash) },
      ]);
      const right = this.SUBRULE2(this.unary);
      left = this.ACTION(() => this.binary(op.image as BinaryOp, left, right));
    });
    return left;
  });

  private unary = this.RULE("unary", (): Node => {
    return this.OR([
      {
        ALT: () => {
          const minus = this.CONSUME(T.Minus);
          const operand = this.SUBRULE(this.unary);
          return this.ACTION(() =>
            this.node(
              (text) => ({
                kind: "unary",
                op: "-",
                operand: operand.expr,
                text,
              }),
              minus.startOffset,
              operand.end,
            ),
          );
        },
      },
      { ALT: () => this.SUBRULE(this.postfix) },
    ]);
  });

  private postfix = this.RULE("postfix", (): Node => {
    let base = this.SUBRULE(this.primary);
    this.MANY(() => {
      this.CONSUME(T.Dot);
      const prop = this.CONSUME(T.Identifier);
      base = this.ACTION(() =>
        this.node(
          (text) => ({
            kind: "member",
            object: base.expr,
            property: prop.image,
            text,
          }),
          base.start,
          prop.endOffset ?? prop.startOffset,
        ),
      );
    });
    return base;
  });

  protected args = this.RULE("args", (): Expr[] => {
    const args: Expr[] = [];
    this.CONSUME(T.LParen);
    this.OPTION(() => {
      const first = this.SUBRULE1(this.expr);
      this.ACTION(() => args.push(first.expr));
      this.MANY(() => {
        this.CONSUME(T.Comma);
        const next = this.SUBRULE2(this.expr);
        this.ACTION(() => args.push(next.expr));
      });
    });
    this.CONSUME(T.RParen);
    return args;
  });

  protected assignment = this.RULE("assignment", (): Assignment => {
    const target = this.SUBRULE(this.path);
    this.CONSUME(T.AssignOp);
    const value = this.SUBRULE(this.expr);
    return this.ACTION(() => ({
      target: target.names,
      value: value.expr,
      span: target.span,
    }));
  });

  protected startAssignment = this.RULE("startAssignment", (): Assignment => {
    const target = this.SUBRULE(this.path);
    this.CONSUME(T.Equals);
    const value = this.SUBRULE(this.expr);
    return this.ACTION(() => ({
      target: target.names,
      value: value.expr,
      span: target.span,
    }));
  });

  private path = this.RULE("path", (): { names: string[]; span: Span } => {
    const previous = this.LA(0);
    const first = this.CONSUME1(T.Identifier);
    const names: string[] = [];
    this.ACTION(() => names.push(first.image));
    this.MANY(() => {
      this.CONSUME(T.Dot);
      const next = this.CONSUME2(T.Identifier);
      this.ACTION(() => names.push(next.image));
    });
    // A leading effect keyword belongs to this assignment. Diagnostics still point at the path.
    return this.ACTION(() => ({
      names,
      span: this.span(
        first,
        undefined,
        previous.tokenType === T.Effect ? previous : first,
      ),
    }));
  });
}
