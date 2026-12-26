import type {
  ArrowDecl,
  DefineDecl,
  EntityDecl,
  Expr,
  InstanceDecl,
  IconDecl,
  LookDecl,
  OpDecl,
  PlaceDecl,
  Property,
  ScenarioDecl,
  TypeRef,
  UseDecl,
  ValueDecl,
  ValueDef,
} from "../../../../src/dsl/ast.js";
import { ExpressionRules } from "./expressions.js";
import * as T from "./tokens.js";

export type TopDecl =
  | { kind: "arrow"; decl: ArrowDecl }
  | { kind: "look"; decl: LookDecl }
  | { kind: "icon"; decl: IconDecl }
  | { kind: "use"; decl: UseDecl }
  | { kind: "value"; decl: ValueDecl }
  | { kind: "entity"; decl: EntityDecl }
  | { kind: "define"; decl: DefineDecl }
  | { kind: "op"; decl: OpDecl }
  | { kind: "instance"; decl: InstanceDecl }
  | { kind: "place"; decl: PlaceDecl }
  | { kind: "scenario"; decl: ScenarioDecl };

export abstract class DeclarationRules extends ExpressionRules {
  protected valueDecl = this.RULE("valueDecl", (): TopDecl => {
    const kw = this.CONSUME(T.Value);
    const name = this.CONSUME(T.Identifier);
    this.CONSUME(T.Equals);
    const def = this.SUBRULE(this.valueDef);
    return this.ACTION(() => ({
      kind: "value",
      decl: { name: name.image, def, span: this.span(kw) },
    }));
  });

  private valueDef = this.RULE("valueDef", (): ValueDef => {
    this.ACTION(() => this.rejectComposite(T.Colon));
    return this.OR([
      { ALT: () => this.numberDef() },
      {
        ALT: () => {
          this.CONSUME(T.BooleanKw);
          return { kind: "boolean" } as const;
        },
      },
      {
        ALT: () => {
          this.CONSUME(T.TextKw);
          return { kind: "text" } as const;
        },
      },
      {
        ALT: () => {
          const members: string[] = [];
          const first = this.CONSUME1(T.Identifier);
          this.ACTION(() => members.push(first.image));
          this.MANY(() => {
            this.CONSUME(T.Pipe);
            const next = this.CONSUME2(T.Identifier);
            this.ACTION(() => members.push(next.image));
          });
          return { kind: "enum", members } as const;
        },
      },
    ]);
  });

  private numberDef(): ValueDef {
    this.CONSUME(T.NumberKw);
    let min: number | undefined;
    let max: number | undefined;
    let unit: string | undefined;
    this.OPTION(() => {
      const lo = this.CONSUME1(T.NumberLit);
      this.CONSUME(T.DotDot);
      const hi = this.CONSUME2(T.NumberLit);
      this.ACTION(() => {
        min = Number(lo.image);
        max = Number(hi.image);
      });
    });
    this.OPTION2(() => {
      this.CONSUME(T.Unit);
      const u = this.CONSUME(T.StringLit);
      this.ACTION(() => (unit = T.unquote(u.image)));
    });
    return this.ACTION((): ValueDef => ({
      kind: "number",
      ...(min !== undefined ? { min } : {}),
      ...(max !== undefined ? { max } : {}),
      ...(unit !== undefined ? { unit } : {}),
    }));
  }

  protected typeRef = this.RULE("typeRef", (): TypeRef => {
    return this.OR([
      { ALT: () => this.setType() },
      {
        ALT: () => {
          this.CONSUME(T.NumberKw);
          return { kind: "number" } as const;
        },
      },
      {
        ALT: () => {
          this.CONSUME(T.BooleanKw);
          return { kind: "boolean" } as const;
        },
      },
      {
        ALT: () => {
          this.CONSUME(T.TextKw);
          return { kind: "text" } as const;
        },
      },
      {
        ALT: () => {
          const name = this.CONSUME2(T.Identifier);
          let optional = false;
          this.OPTION(() => {
            this.CONSUME(T.Question);
            optional = true;
          });
          return this.ACTION((): TypeRef => ({
            kind: "named",
            name: name.image,
            optional,
          }));
        },
      },
    ]);
  });

  private setType(): TypeRef {
    this.CONSUME(T.SetKw);
    this.CONSUME(T.Of);
    const of = this.CONSUME1(T.Identifier);
    return this.ACTION((): TypeRef => ({ kind: "set", of: of.image }));
  }

  protected entityDecl = this.RULE("entityDecl", (): TopDecl => {
    const kw = this.CONSUME(T.Entity);
    const name = this.CONSUME1(T.Identifier);
    const properties: Property[] = [];
    this.CONSUME(T.LCurly);
    this.MANY(() => {
      const prop = this.CONSUME2(T.Identifier);
      this.CONSUME(T.Colon);
      const type = this.SUBRULE(this.typeRef);
      let initial: Expr | undefined;
      this.OPTION(() => {
        this.CONSUME(T.Equals);
        const e = this.SUBRULE(this.expr);
        this.ACTION(() => (initial = e.expr));
      });
      this.ACTION(() => {
        const property = {
          name: prop.image,
          type,
          ...(initial !== undefined ? { default: initial } : {}),
        };
        properties.push(this.comments.mark(property, prop));
      });
    });
    const close = this.CONSUME(T.RCurly);
    return this.ACTION(() => ({
      kind: "entity",
      decl: { name: name.image, properties, span: this.span(kw, close) },
    }));
  });
}
