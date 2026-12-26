import { DslSyntaxError } from "../../../../src/dsl/errors.js";
import type { TopDecl } from "./declarations.js";
import { ScenarioRules } from "./scenarios.js";
import * as T from "./tokens.js";

export abstract class LookRules extends ScenarioRules {
  protected declarationWord(word: string): boolean {
    return this.LA(1).image === word && this.LA(2).tokenType !== T.Colon;
  }

  protected lookDecl = this.RULE("lookDecl", (): TopDecl => {
    const kw = this.CONSUME1(T.Identifier);
    const entity = this.CONSUME2(T.Identifier);
    const parts = this.lookParts();
    return this.ACTION(() => {
      const span = this.span(kw);
      if (!Object.keys(parts).length)
        throw new DslSyntaxError("look needs an icon, shape or color", span);
      return {
        kind: "look",
        decl: {
          entity: entity.image,
          ...parts,
          span,
        },
      };
    });
  });

  private lookParts() {
    let icon: string | undefined;
    let shape: string | undefined;
    let color: string | undefined;
    this.OPTION({
      GATE: () =>
        this.declarationWord("icon") && this.LA(3).tokenType !== T.StringLit,
      DEF: () => {
        this.CONSUME3(T.Identifier);
        const name = this.CONSUME4(T.Identifier);
        this.ACTION(() => (icon = name.image));
      },
    });
    this.OPTION2({
      GATE: () => this.declarationWord("shape"),
      DEF: () => {
        this.CONSUME5(T.Identifier);
        const name = this.CONSUME6(T.Identifier);
        this.ACTION(() => (shape = name.image));
      },
    });
    this.OPTION3({
      GATE: () => this.declarationWord("color"),
      DEF: () => {
        this.CONSUME7(T.Identifier);
        const value = this.CONSUME(T.StringLit);
        this.ACTION(() => (color = T.unquote(value.image)));
      },
    });
    return {
      ...(icon && { icon }),
      ...(shape && { shape }),
      ...(color !== undefined && { color }),
    };
  }

  protected arrowDecl = this.RULE("arrowDecl", (): TopDecl => {
    const kw = this.CONSUME1(T.Identifier);
    const op = this.CONSUME2(T.Identifier);
    let outcome: string | undefined;
    let line: string | undefined;
    let color: string | undefined;
    this.OPTION(() => {
      this.CONSUME(T.OutcomeKw);
      const name = this.CONSUME3(T.Identifier);
      this.ACTION(() => (outcome = name.image));
    });
    const label = this.CONSUME1(T.StringLit);
    this.OPTION2({
      GATE: () => this.declarationWord("line"),
      DEF: () => {
        this.CONSUME4(T.Identifier);
        const value = this.CONSUME5(T.Identifier);
        this.ACTION(() => (line = value.image));
      },
    });
    this.OPTION3({
      GATE: () => this.declarationWord("color"),
      DEF: () => {
        this.CONSUME6(T.Identifier);
        const value = this.CONSUME2(T.StringLit);
        this.ACTION(() => (color = T.unquote(value.image)));
      },
    });
    return this.ACTION(() => ({
      kind: "arrow",
      decl: {
        op: op.image,
        label: T.unquote(label.image),
        span: this.span(kw),
        ...(outcome && { outcome }),
        ...(line && { line }),
        ...(color !== undefined && { color }),
      },
    }));
  });

  protected iconDecl = this.RULE("iconDecl", (): TopDecl => {
    const kw = this.CONSUME1(T.Identifier);
    const id = this.CONSUME2(T.Identifier);
    const path = this.CONSUME(T.StringLit);
    return this.ACTION(() => ({
      kind: "icon",
      decl: { id: id.image, path: T.unquote(path.image), span: this.span(kw) },
    }));
  });
}
