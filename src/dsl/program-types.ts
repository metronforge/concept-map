import type {
  ArrowDecl,
  DefineDecl,
  EntityDecl,
  IconDecl,
  LookDecl,
  InstanceDecl,
  OpDecl,
  PlaceDecl,
  ValueDecl,
} from "./ast.js";
import type { FlatScenario, FlatStep } from "./lanes.js";

export type { FlatScenario, FlatStep };

/**
 * A loaded program: every declaration reachable through `use`, plus the
 * scenarios of the main file. This is the JSON intermediate representation.
 * @beta
 * @experimental
 */
export interface Program {
  readonly rules?: readonly Pick<DefineDecl, "name" | "body" | "span">[];
  readonly arrows?: readonly ArrowDecl[];
  readonly looks?: readonly LookDecl[];
  readonly icons?: readonly IconDecl[];
  readonly file: string;
  readonly values: readonly ValueDecl[];
  readonly entities: readonly EntityDecl[];
  readonly defines: readonly DefineDecl[];
  readonly ops: readonly OpDecl[];
  readonly instances: readonly InstanceDecl[];
  readonly places: readonly PlaceDecl[];
  readonly scenarios: readonly FlatScenario[];
}
