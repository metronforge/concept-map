import type { Assignment, Expr, Span } from "../../../../src/dsl/ast.js";
import { PrimaryRules, type Node } from "./primary.js";
import * as T from "./tokens.js";

export abstract class OperandRules extends PrimaryRules {
  protected unary = this.RULE("unary", (): Node => {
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

  protected path = this.RULE("path", (): { names: string[]; span: Span } => {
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
