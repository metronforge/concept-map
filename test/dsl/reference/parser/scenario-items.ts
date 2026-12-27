import type { IToken } from "chevrotain";
import type { Lane, ScenarioItem, Step } from "../../../../src/dsl/ast.js";
import { OperationRules } from "./operations.js";
import * as T from "./tokens.js";

export abstract class ScenarioItemRules extends OperationRules {
  protected scenarioItem = this.RULE("scenarioItem", (): ScenarioItem => {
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
  ): Pick<Step, "by" | "outcome" | "refused" | "actual" | "note" | "after"> {
    let by: string | undefined;
    let actual: string | undefined;
    let note: string | undefined;
    this.OPTION(() => {
      tokens.push(this.CONSUME(T.By));
      const b = this.CONSUME2(T.Identifier);
      this.ACTION(() => (by = b.image));
    });
    const choice = this.stepChoice(tokens);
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
      ...choice,
      ...(actual !== undefined ? { actual } : {}),
      ...(note !== undefined ? { note } : {}),
      ...(after.length > 0 ? { after } : {}),
    };
  }

  private stepChoice(tokens: IToken[]): Pick<Step, "outcome" | "refused"> {
    let choice: Pick<Step, "outcome" | "refused"> = {};
    this.OPTION2(() =>
      this.OR([
        {
          ALT: () => {
            tokens.push(this.CONSUME(T.OutcomeKw));
            const outcome = this.CONSUME3(T.Identifier);
            this.ACTION(() => (choice = { outcome: outcome.image }));
          },
        },
        {
          GATE: () => this.LA(1).image === "refused",
          ALT: () => {
            tokens.push(this.CONSUME4(T.Identifier));
            this.ACTION(() => (choice = { refused: true }));
          },
        },
      ]),
    );
    return choice;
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
}
