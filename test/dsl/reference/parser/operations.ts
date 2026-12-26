import type { IToken } from "chevrotain";
import type {
  Assignment,
  Expr,
  Outcome,
  Param,
} from "../../../../src/dsl/ast.js";
import { DeclarationRules, type TopDecl } from "./declarations.js";
import * as T from "./tokens.js";

export abstract class OperationRules extends DeclarationRules {
  private param = this.RULE("param", (): Param => {
    const name = this.CONSUME(T.Identifier);
    this.CONSUME(T.Colon);
    const type = this.SUBRULE(this.typeRef);
    return this.ACTION(() => ({ name: name.image, type }));
  });

  private params = this.RULE("params", (): Param[] => {
    const params: Param[] = [];
    this.CONSUME(T.LParen);
    this.OPTION(() => {
      const first = this.SUBRULE1(this.param);
      this.ACTION(() => params.push(first));
      this.MANY(() => {
        this.CONSUME(T.Comma);
        const next = this.SUBRULE2(this.param);
        this.ACTION(() => params.push(next));
      });
    });
    this.CONSUME(T.RParen);
    return params;
  });

  protected defineDecl = this.RULE("defineDecl", (): TopDecl => {
    const kw = this.CONSUME(T.Define);
    const name = this.CONSUME(T.Identifier);
    const params = this.SUBRULE(this.params);
    this.CONSUME(T.Equals);
    const body = this.SUBRULE(this.expr);
    return this.ACTION(() => ({
      kind: "define",
      decl: { name: name.image, params, body: body.expr, span: this.span(kw) },
    }));
  });

  private effectBlock = this.RULE("effectBlock", (): Assignment[] => {
    const effects: Assignment[] = [];
    this.CONSUME(T.Effect);
    this.AT_LEAST_ONE(() => {
      const a = this.SUBRULE(this.assignment);
      this.ACTION(() => effects.push(a));
    });
    return effects;
  });

  private outcome = this.RULE("outcome", (): Outcome => {
    const kw = this.CONSUME(T.OutcomeKw);
    const name = this.CONSUME(T.Identifier);
    let when: Expr | undefined;
    const effects: Assignment[] = [];
    this.OPTION(() => {
      this.CONSUME(T.When);
      const cond = this.SUBRULE(this.expr);
      this.ACTION(() => (when = cond.expr));
    });
    const close = this.OPTION2(() => {
      this.CONSUME(T.LCurly);
      this.MANY(() => {
        const block = this.SUBRULE(this.effectBlock);
        this.ACTION(() => effects.push(...block));
      });
      return this.CONSUME(T.RCurly);
    });
    return this.ACTION(() =>
      this.comments.mark(
        { name: name.image, ...(when ? { when } : {}), effects },
        kw,
        close,
      ),
    );
  });

  protected opDecl = this.RULE("opDecl", (): TopDecl => {
    const kw = this.CONSUME(T.Op);
    const name = this.CONSUME1(T.Identifier);
    const params = this.SUBRULE(this.params);
    let performer: Param | undefined;
    let details: string | undefined;
    const requires: Expr[] = [];
    const effects: Assignment[] = [];
    const outcomes: Outcome[] = [];
    this.OPTION(() => {
      this.CONSUME(T.By);
      const p = this.SUBRULE(this.param);
      this.ACTION(() => (performer = p));
    });
    this.OPTION2(() => {
      this.CONSUME(T.Details);
      const d = this.CONSUME(T.StringLit);
      this.ACTION(() => (details = T.unquote(d.image)));
    });
    const close = this.OPTION3(() =>
      this.operationBody(requires, effects, outcomes),
    );
    return this.ACTION(() => ({
      kind: "op",
      decl: {
        name: name.image,
        params,
        ...(performer ? { performer } : {}),
        ...(details !== undefined ? { details } : {}),
        requires,
        effects,
        outcomes,
        span: this.span(kw, close),
      },
    }));
  });

  private operationBody(
    requires: Expr[],
    effects: Assignment[],
    outcomes: Outcome[],
  ): IToken {
    this.CONSUME(T.LCurly);
    this.MANY(() => {
      this.OR([
        {
          ALT: () => {
            const kw = this.CONSUME(T.Requires);
            const cond = this.SUBRULE(this.expr);
            this.ACTION(() => requires.push(this.comments.mark(cond.expr, kw)));
          },
        },
        {
          ALT: () => {
            const block = this.SUBRULE(this.effectBlock);
            this.ACTION(() => effects.push(...block));
          },
        },
        {
          ALT: () => {
            const o = this.SUBRULE(this.outcome);
            this.ACTION(() => outcomes.push(o));
          },
        },
      ]);
    });
    return this.CONSUME(T.RCurly);
  }
}
