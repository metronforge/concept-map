import type { BinaryOp } from "../../../../src/dsl/ast.js";
import type { Node } from "./primary.js";
import * as T from "./tokens.js";

import { OperandRules } from "./operands.js";

export abstract class ExpressionRules extends OperandRules {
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
}
