import type {
  DefineDecl,
  EntityDecl,
  FileAst,
  InstanceDecl,
  OpDecl,
  PlaceDecl,
  Relation,
  ScenarioDecl,
  UseDecl,
  ValueDecl,
} from "../../../../src/dsl/ast.js";
import type { TopDecl } from "./declarations.js";
import { LookRules } from "./looks.js";
import * as T from "./tokens.js";

export class CmpParser extends LookRules {
  constructor() {
    super();
    this.performSelfAnalysis();
  }

  file_ = this.RULE("file", (): TopDecl[] => {
    const decls: TopDecl[] = [];
    this.MANY(() => {
      const decl = this.OR([
        { ALT: () => this.SUBRULE(this.useDecl) },
        { ALT: () => this.SUBRULE(this.valueDecl) },
        { ALT: () => this.SUBRULE(this.entityDecl) },
        { ALT: () => this.SUBRULE(this.defineDecl) },
        { ALT: () => this.SUBRULE(this.opDecl) },
        {
          GATE: () => this.declarationWord("look"),
          ALT: () => this.SUBRULE(this.lookDecl),
        },
        {
          GATE: () => this.declarationWord("icon"),
          ALT: () => this.SUBRULE(this.iconDecl),
        },
        {
          GATE: () => this.declarationWord("arrow"),
          ALT: () => this.SUBRULE(this.arrowDecl),
        },
        { ALT: () => this.SUBRULE(this.instanceDecl) },
        { ALT: () => this.SUBRULE(this.placeDecl) },
        { ALT: () => this.SUBRULE(this.scenarioDecl) },
      ]);
      this.ACTION(() => decls.push(decl));
    });
    return decls;
  });

  private useDecl = this.RULE("useDecl", (): TopDecl => {
    const kw = this.CONSUME(T.Use);
    const path = this.CONSUME(T.StringLit);
    return this.ACTION(() => ({
      kind: "use",
      decl: { path: T.unquote(path.image), span: this.span(kw) },
    }));
  });

  private instanceDecl = this.RULE("instanceDecl", (): TopDecl => {
    const name = this.CONSUME1(T.Identifier);
    this.CONSUME(T.Colon);
    const type = this.CONSUME2(T.Identifier);
    let label: string | undefined;
    this.OPTION(() => {
      const l = this.CONSUME(T.StringLit);
      this.ACTION(() => (label = T.unquote(l.image)));
    });
    return this.ACTION(() => ({
      kind: "instance",
      decl: {
        name: name.image,
        type: type.image,
        ...(label !== undefined ? { label } : {}),
        span: this.span(name),
      },
    }));
  });

  private placeDecl = this.RULE("placeDecl", (): TopDecl => {
    const kw = this.CONSUME(T.Place);
    const subject = this.CONSUME1(T.Identifier);
    const rel = this.OR([
      { ALT: () => this.CONSUME(T.RightOf) },
      { ALT: () => this.CONSUME(T.LeftOf) },
      { ALT: () => this.CONSUME(T.Above) },
      { ALT: () => this.CONSUME(T.Below) },
    ]);
    const reference = this.CONSUME2(T.Identifier);
    return this.ACTION(() => ({
      kind: "place",
      decl: {
        subject: subject.image,
        relation: rel.image as Relation,
        reference: reference.image,
        span: this.span(kw),
      },
    }));
  });
}

export function collect(file: string, decls: TopDecl[]): FileAst {
  const ast: MutableFile = {
    file,
    uses: [] as UseDecl[],
    values: [] as ValueDecl[],
    entities: [] as EntityDecl[],
    defines: [] as DefineDecl[],
    ops: [] as OpDecl[],
    instances: [] as InstanceDecl[],
    places: [] as PlaceDecl[],
    scenarios: [] as ScenarioDecl[],
  };
  for (const d of decls) {
    if (d.kind === "look") (ast.looks ??= []).push(d.decl);
    else if (d.kind === "icon") (ast.icons ??= []).push(d.decl);
    else if (d.kind === "arrow") (ast.arrows ??= []).push(d.decl);
    else collectDeclaration(ast, d);
  }
  return ast;
}

type MutableFile = {
  -readonly [K in keyof FileAst]: NonNullable<
    FileAst[K]
  > extends readonly (infer T)[]
    ? T[]
    : FileAst[K];
};

function collectDeclaration(
  ast: MutableFile,
  d: Exclude<TopDecl, { kind: "look" | "icon" | "arrow" }>,
): void {
  switch (d.kind) {
    case "use":
      ast.uses.push(d.decl);
      break;
    case "value":
      ast.values.push(d.decl);
      break;
    case "entity":
      ast.entities.push(d.decl);
      break;
    case "define":
      ast.defines.push(d.decl);
      break;
    case "op":
      ast.ops.push(d.decl);
      break;
    case "instance":
      ast.instances.push(d.decl);
      break;
    case "place":
      ast.places.push(d.decl);
      break;
    case "scenario":
      ast.scenarios.push(d.decl);
      break;
  }
}
