import type { ConstraintVerdict } from "./problem.js";
import type { DrawingFacts, PairFact } from "./route-facts.js";
import type { Contact } from "./stages/quality.js";

export interface Reason {
  rule:
    "new" | "deeper" | "total" | "crossings" | "hard" | "constraint" | "exempt";
  ids: string[];
}

export interface Policy {
  tolerance: number;
  allowance: (contact: Contact) => number;
  panel: boolean;
  pinned?: ReadonlySet<string>;
  kinds: readonly PairFact["kind"][];
  /** Combine the cached route facts with this stage’s fixed contacts. */
  pairs?: (facts: DrawingFacts) => PairFact[];
  viewport?: boolean;
  crossings?: boolean;
  hard?: (facts: DrawingFacts) => number;
  hardReference?: DrawingFacts;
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
