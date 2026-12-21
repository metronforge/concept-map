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
  /** Fixed text contacts added only for the current sketch pass. */
  sketchPairs?: WeakMap<DrawingFacts["map"], PairFact[]>;
  viewport?: boolean;
  crossings?: boolean;
  constraint?: (verdict: ConstraintVerdict) => boolean;
  /** For fixed paths, refinement keeps the raw pass's repair test. */
  crossingConstraint?: Policy["constraint"];
  /** Repairs proved during placement that geometry alone cannot verify. */
  crossingRepairs?: (reference: DrawingFacts) => readonly string[];
  conflictIds?: (
    contacts: readonly Contact[],
    map: DrawingFacts["map"],
  ) => string[];
}
