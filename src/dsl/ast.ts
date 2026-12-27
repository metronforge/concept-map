// Abstract syntax of a .cmp file, as plain JSON.
import type { Expr } from "./ast/expressions.js";
export type { Expr, BinaryOp } from "./ast/expressions.js";
import type {
  ArrowDecl,
  IconDecl,
  LookDecl,
  ShowPath,
  Span,
} from "./ast/presentation.js";
export type * from "./ast/presentation.js";
/** @beta @experimental */
export type TypeRef =
  | { readonly kind: "number" }
  | { readonly kind: "boolean" }
  | { readonly kind: "text" }
  | {
      readonly kind: "named";
      readonly name: string;
      readonly optional: boolean;
    }
  | { readonly kind: "set"; readonly of: string };

/** @beta @experimental */
export type ValueDef =
  | {
      readonly kind: "number";
      readonly min?: number;
      readonly max?: number;
      readonly unit?: string;
    }
  | { readonly kind: "boolean" }
  | { readonly kind: "text" }
  | { readonly kind: "enum"; readonly members: readonly string[] };

/** @beta @experimental */
export interface ValueDecl {
  readonly name: string;
  readonly def: ValueDef;
  readonly span: Span;
}

/** @beta @experimental */
export interface Property {
  readonly name: string;
  readonly type: TypeRef;
  /** Value an instance starts with unless the scenario's start says otherwise. */
  readonly default?: Expr;
}

/** @beta @experimental */
export interface EntityDecl {
  readonly name: string;
  readonly properties: readonly Property[];
  readonly span: Span;
}

/** @beta @experimental */
export interface Param {
  readonly name: string;
  readonly type: TypeRef;
}

/** @beta @experimental */
export interface Assignment {
  readonly target: readonly string[];
  readonly value: Expr;
  readonly span: Span;
}

/** @beta @experimental */
export interface DefineDecl {
  readonly name: string;
  readonly params: readonly Param[];
  readonly body: Expr;
  readonly span: Span;
}

/** @beta @experimental */
export interface Outcome {
  readonly name: string;
  readonly when?: Expr;
  readonly effects: readonly Assignment[];
}

/** @beta @experimental */
export interface OpDecl {
  readonly name: string;
  readonly params: readonly Param[];
  readonly performer?: Param;
  readonly details?: string;
  readonly requires: readonly Expr[];
  readonly effects: readonly Assignment[];
  readonly outcomes: readonly Outcome[];
  readonly span: Span;
}

/** @beta @experimental */
export interface InstanceDecl {
  readonly name: string;
  readonly type: string;
  /** How the instance is labelled on a map; defaults to its name. */
  readonly label?: string;
  readonly span: Span;
}

/** @beta @experimental */
export type Relation = "right-of" | "left-of" | "above" | "below";

/** @beta @experimental */
export interface PlaceDecl {
  readonly subject: string;
  readonly relation: Relation;
  readonly reference: string;
  readonly span: Span;
}

/** @beta @experimental */
export interface Step {
  readonly kind: "step";
  readonly label: string;
  readonly op: string;
  readonly args: readonly Expr[];
  readonly by?: string;
  readonly outcome?: string;
  readonly refused?: true;
  readonly actual?: string;
  readonly note?: string;
  /** Labels of steps in other lanes of the same parallel block. */
  readonly after?: readonly string[];
  readonly span: Span;
}
/** @beta @experimental */
export interface Repeat {
  readonly kind: "repeat";
  readonly times: number;
  readonly items: readonly ScenarioItem[];
  readonly span: Span;
}

/** @beta @experimental */
export interface Lane {
  readonly actor: string;
  readonly items: readonly ScenarioItem[];
  readonly span: Span;
}

/** @beta @experimental */
export interface Parallel {
  readonly kind: "parallel";
  readonly lanes: readonly Lane[];
  readonly span: Span;
}

/** @beta @experimental */
export type ScenarioItem = Step | Repeat | Parallel;

/** @beta @experimental */
export interface EndDecl {
  readonly label: string;
  readonly conditions: readonly Expr[];
  readonly span: Span;
}

/** @beta @experimental */
export interface ScenarioDecl {
  readonly name: string;
  readonly view?: string;
  /** For `view states`: the entities to draw; all changing entities when empty. */
  readonly viewOf?: readonly string[];
  /** An empty list hides the variable table. */
  readonly show?: readonly ShowPath[];
  readonly start: readonly Assignment[];
  readonly items: readonly ScenarioItem[];
  readonly ends: readonly EndDecl[];
  readonly span: Span;
}

/** @beta @experimental */
export interface UseDecl {
  readonly path: string;
  readonly span: Span;
}

/** @beta @experimental */
export interface FileAst {
  readonly rules?: readonly Pick<DefineDecl, "name" | "body" | "span">[];
  readonly arrows?: readonly ArrowDecl[];
  readonly looks?: readonly LookDecl[];
  readonly icons?: readonly IconDecl[];
  readonly file: string;
  readonly uses: readonly UseDecl[];
  readonly values: readonly ValueDecl[];
  readonly entities: readonly EntityDecl[];
  readonly defines: readonly DefineDecl[];
  readonly ops: readonly OpDecl[];
  readonly instances: readonly InstanceDecl[];
  readonly places: readonly PlaceDecl[];
  readonly scenarios: readonly ScenarioDecl[];
}
