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
} from "../ast.js";
import type { TopDecl } from "./declarations.js";
import { ScenarioRules } from "./scenarios.js";
import * as T from "./tokens.js";

export class CmpParser extends ScenarioRules {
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
  const ast = {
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
  for (const d of decls) collectDeclaration(ast, d);
  return ast;
}

function collectDeclaration(
  ast: {
    [K in keyof FileAst]: FileAst[K] extends readonly (infer T)[]
      ? T[]
      : FileAst[K];
  },
  d: TopDecl,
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
