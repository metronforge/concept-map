import type {
  LayoutNode,
  LayoutEdge,
  LayoutLane,
  StatedHint,
} from "./types.js";

export type Strength = "required" | "preferred";
/** Stated relations between boxes: exact rows on the 1/64 grid. */
export type StatedRelation = Extract<
  StatedHint,
  { kind: "relation" | "align" | "between" | "equalSpacing" }
>;
type RelationKind = StatedRelation["kind"];
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;
export const isStatedRelation = <T extends { kind: string }>(
  c: T,
): c is Extract<T, { kind: RelationKind }> =>
  c.kind === "relation" ||
  c.kind === "align" ||
  c.kind === "between" ||
  c.kind === "equalSpacing";
export type Direction = "down" | "right";
type Side = "top" | "right" | "bottom" | "left";
/** Stated constraints carry their source path; derived intent leaves it absent. */
export type Constraint = {
  strength: Strength;
  origin?: "stated";
  path?: string;
} & (
  | { kind: "direction"; direction: Direction }
  | { kind: "lanes"; direction: Direction; lanes: readonly string[] }
  | { kind: "order"; nodes: readonly string[] }
  | { kind: "mainPath"; edges: readonly string[] }
  | { kind: "free"; edge: string }
  | { kind: "sameRank"; nodes: readonly string[] }
  | DistributiveOmit<StatedRelation, "strength" | "origin" | "path">
  | { kind: "pin"; node: string; position: readonly [number, number] }
  | { kind: "side"; edge: string; end: "from" | "to"; side: Side }
);
/** A strength covers both origins; an object declares each origin separately. */
export type Capabilities = Partial<
  Record<
    Constraint["kind"],
    Strength | { derived?: Strength; stated?: Strength }
  >
>;
/** Internal stages may also run on their own, outside a layout call. */
export interface AttemptCounter {
  readonly attempt?: () => void;
}

/** Measured input only: no proposed node positions, routes or view box. */
export interface LayoutProblem extends AttemptCounter {
  readonly reportHintDefects?: boolean;
  nodes: readonly LayoutNode[];
  edges: readonly LayoutEdge[];
  groups: readonly LayoutLane[];
  constraints: readonly Constraint[];
}
/** Independent verdict about source intent on a drawing. */
export type ConstraintVerdict = { message: string } & (
  | ({ holds: null } & Extract<StatedHint, { kind: "free" }>)
  | ({ holds: null } & Extract<StatedHint, { kind: "pin" }>)
  | ({ holds: boolean } & (
      | { kind: "lanes"; strength: "required" }
      | {
          kind: "sameRank";
          strength: Strength;
          origin: "stated";
          path: string;
          nodes: readonly string[];
        }
      | Extract<StatedHint, { kind: "side" }>
      | Extract<StatedHint, { kind: "pin" }>
      | Extract<
          StatedHint,
          { kind: "relation" | "align" | "between" | "equalSpacing" }
        >
    ))
);
