import type { ConstraintVerdict } from "./problem.js";
import type { DrawingFacts, PairFact } from "./route-facts.js";
import type { Contact } from "./stages/quality.js";

export interface Reason {
  rule: "new" | "deeper" | "total" | "crossings" | "constraint" | "exempt";
  ids: string[];
}

export interface Policy {
  tolerance: number;
  allowance: (contact: Contact) => number;
  panel: boolean;
  pinned?: ReadonlySet<string>;
  kinds: readonly PairFact["kind"][];
  viewport?: boolean;
  crossings?: boolean;
  constraint?: (verdict: ConstraintVerdict) => boolean;
  /** For fixed paths, refinement keeps the raw pass's repair test. */
  crossingConstraint?: Policy["constraint"];
  conflictIds?: (
    contacts: readonly Contact[],
    map: DrawingFacts["map"],
  ) => string[];
}
