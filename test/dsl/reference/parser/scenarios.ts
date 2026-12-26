import type { IToken } from "chevrotain";
import type {
  Assignment,
  EndDecl,
  Expr,
  ScenarioDecl,
  ScenarioItem,
  ShowPath,
} from "../../../../src/dsl/ast.js";
import type { TopDecl } from "./declarations.js";
import { ScenarioItemRules } from "./scenario-items.js";
import * as T from "./tokens.js";

export abstract class ScenarioRules extends ScenarioItemRules {
  protected scenarioDecl = this.RULE("scenarioDecl", (): TopDecl => {
    const kw = this.CONSUME(T.Scenario);
    const name = this.CONSUME(T.StringLit);
    const items: ScenarioItem[] = [];
    const ends: EndDecl[] = [];
    this.CONSUME(T.LCurly);
    const viewToken = this.LA(1);
    const view = this.viewClause();
    const showToken = this.LA(1);
    const show = this.showClause();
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
        ...(show !== undefined
          ? { show: this.comments.mark(show, showToken) }
          : {}),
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
      this.MANY4({
        GATE: () => !this.startsShow(),
        DEF: () => {
          const of = this.CONSUME2(T.Identifier);
          this.ACTION(() => viewOf.push(of.image));
        },
      });
    });
    return {
      ...(view !== undefined ? { view } : {}),
      ...(viewOf.length > 0 ? { viewOf } : {}),
    };
  }

  private startsShow(): boolean {
    return (
      this.LA(1).image === "show" &&
      (this.LA(2).tokenType === T.None ||
        (this.LA(2).tokenType === T.Identifier &&
          this.LA(3).tokenType === T.Dot))
    );
  }

  private showClause(): ShowPath[] | undefined {
    let paths: ShowPath[] | undefined;
    this.OPTION3({
      GATE: () => this.LA(1).image === "show",
      DEF: () => {
        this.CONSUME(T.Identifier);
        this.ACTION(() => {
          paths = [];
        });
        this.OR([
          { ALT: () => this.CONSUME(T.None) },
          {
            ALT: () => {
              const first = this.SUBRULE(this.path);
              this.ACTION(() => paths!.push(first));
              this.MANY5(() => {
                this.CONSUME(T.Comma);
                const next = this.SUBRULE2(this.path);
                this.ACTION(() => paths!.push(next));
              });
            },
          },
        ]);
      },
    });
    return paths;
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
