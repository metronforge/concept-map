import type { IToken } from "chevrotain";
import type {
  Assignment,
  EndDecl,
  Expr,
  Lane,
  ScenarioDecl,
  ScenarioItem,
  Step,
} from "../ast.js";
import type { TopDecl } from "./declarations.js";
import { OperationRules } from "./operations.js";
import * as T from "./tokens.js";

export abstract class ScenarioRules extends OperationRules {
  protected scenarioDecl = this.RULE("scenarioDecl", (): TopDecl => {
    const kw = this.CONSUME(T.Scenario);
    const name = this.CONSUME(T.StringLit);
    const items: ScenarioItem[] = [];
    const ends: EndDecl[] = [];
    this.CONSUME(T.LCurly);
    const viewToken = this.LA(1);
    const view = this.viewClause();
    const start = this.startBlock();
    this.MANY2(() => {
      const item = this.SUBRULE(this.scenarioItem);
      this.ACTION(() => items.push(item));
    });
    this.MANY3(() => {
      const e = this.SUBRULE(this.endDecl);
      this.ACTION(() => ends.push(e));
    });
    const close = this.CONSUME(T.RCurly);
    return this.ACTION(() => {
      const decl = {
        name: T.unquote(name.image),
        ...view,
        start,
        items,
        ends,
        span: this.span(kw, close),
      };
      if (view.view) this.comments.mark(decl, viewToken);
      return { kind: "scenario", decl };
    });
  });

  private viewClause(): Pick<ScenarioDecl, "view" | "viewOf"> {
    let view: string | undefined;
    const viewOf: string[] = [];
    this.OPTION(() => {
      this.CONSUME(T.View);
      const v = this.CONSUME1(T.Identifier);
      this.ACTION(() => (view = v.image));
      this.MANY4(() => {
        const of = this.CONSUME2(T.Identifier);
        this.ACTION(() => viewOf.push(of.image));
      });
    });
    return {
      ...(view !== undefined ? { view } : {}),
      ...(viewOf.length > 0 ? { viewOf } : {}),
    };
  }

  private startBlock(): Assignment[] {
    const start: Assignment[] = [];
    this.OPTION2(() => {
      const kw = this.CONSUME(T.Start);
      this.CONSUME2(T.LCurly);
      this.MANY(() => {
        const a = this.SUBRULE(this.startAssignment);
        this.ACTION(() => start.push(a));
      });
      const close = this.CONSUME2(T.RCurly);
      this.ACTION(() => this.comments.mark(start, kw, close));
    });
    return start;
  }

  private scenarioItem = this.RULE("scenarioItem", (): ScenarioItem => {
    return this.OR([
      { ALT: () => this.SUBRULE(this.step) },
      { ALT: () => this.SUBRULE(this.parallel) },
      { ALT: () => this.SUBRULE(this.repeat) },
    ]);
  });

  private step = this.RULE("step", (): Step => {
    const kw = this.CONSUME(T.StepKw);
    const label = this.CONSUME1(T.StringLit);
    this.CONSUME(T.Colon);
    const op = this.CONSUME1(T.Identifier);
    const args = this.SUBRULE(this.args);
    const tokens: IToken[] = [];
    const attributes = this.stepAttributes(tokens);
    const span = this.ACTION(() => this.span(kw));
    this.ACTION(() => this.comments.step(span, tokens));
    return this.ACTION(() => ({
      kind: "step",
      label: T.unquote(label.image),
      op: op.image,
      args,
      ...attributes,
      span,
    }));
  });

  private stepAttributes(
    tokens: IToken[],
  ): Pick<Step, "by" | "outcome" | "actual" | "note" | "after"> {
    let by: string | undefined;
    let outcome: string | undefined;
    let actual: string | undefined;
    let note: string | undefined;
    this.OPTION(() => {
      tokens.push(this.CONSUME(T.By));
      const b = this.CONSUME2(T.Identifier);
      this.ACTION(() => (by = b.image));
    });
    this.OPTION2(() => {
      tokens.push(this.CONSUME(T.OutcomeKw));
      const o = this.CONSUME3(T.Identifier);
      this.ACTION(() => (outcome = o.image));
    });
    this.OPTION3(() => {
      tokens.push(this.CONSUME(T.Actual));
      const a = this.CONSUME2(T.StringLit);
      this.ACTION(() => (actual = T.unquote(a.image)));
    });
    this.OPTION4(() => {
      tokens.push(this.CONSUME(T.Note));
      const n = this.CONSUME3(T.StringLit);
      this.ACTION(() => (note = T.unquote(n.image)));
    });
    const after = this.afterClause(tokens);
    return {
      ...(by !== undefined ? { by } : {}),
      ...(outcome !== undefined ? { outcome } : {}),
      ...(actual !== undefined ? { actual } : {}),
      ...(note !== undefined ? { note } : {}),
      ...(after.length > 0 ? { after } : {}),
    };
  }

  private afterClause(tokens: IToken[]): string[] {
    const after: string[] = [];
    this.OPTION5(() => {
      tokens.push(this.CONSUME(T.After));
      this.AT_LEAST_ONE_SEP({
        SEP: T.Comma,
        DEF: () => {
          const target = this.CONSUME4(T.StringLit);
          this.ACTION(() => after.push(T.unquote(target.image)));
        },
      });
    });
    return after;
  }

  private parallel = this.RULE("parallel", (): ScenarioItem => {
    const kw = this.CONSUME(T.Parallel);
    const lanes: Lane[] = [];
    this.CONSUME(T.LCurly);
    this.AT_LEAST_ONE(() => {
      const laneKw = this.CONSUME(T.LaneKw);
      const actor = this.CONSUME(T.Identifier);
      const items: ScenarioItem[] = [];
      this.CONSUME2(T.LCurly);
      this.MANY(() => {
        const item = this.SUBRULE(this.scenarioItem);
        this.ACTION(() => items.push(item));
      });
      const close = this.CONSUME2(T.RCurly);
      this.ACTION(() =>
        lanes.push({
          actor: actor.image,
          items,
          span: this.span(laneKw, close),
        }),
      );
    });
    const close = this.CONSUME(T.RCurly);
    return this.ACTION(() => ({
      kind: "parallel",
      lanes,
      span: this.span(kw, close),
    }));
  });

  private repeat = this.RULE("repeat", (): ScenarioItem => {
    const kw = this.CONSUME(T.Repeat);
    const times = this.CONSUME(T.NumberLit);
    const items: ScenarioItem[] = [];
    this.CONSUME(T.LCurly);
    this.MANY(() => {
      const item = this.SUBRULE(this.scenarioItem);
      this.ACTION(() => items.push(item));
    });
    const close = this.CONSUME(T.RCurly);
    return this.ACTION(() => ({
      kind: "repeat",
      times: Number(times.image),
      items,
      span: this.span(kw, close),
    }));
  });

  private endDecl = this.RULE("endDecl", (): EndDecl => {
    const kw = this.CONSUME(T.End);
    const label = this.CONSUME(T.StringLit);
    const conditions: Expr[] = [];
    this.CONSUME(T.LCurly);
    this.MANY(() => {
      const first = this.LA(1);
      const c = this.SUBRULE(this.expr);
      this.ACTION(() => conditions.push(this.comments.mark(c.expr, first)));
    });
    const close = this.CONSUME(T.RCurly);
    return this.ACTION(() => ({
      label: T.unquote(label.image),
      conditions,
      span: this.span(kw, close),
    }));
  });
}
