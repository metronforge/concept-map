import { crossingConflicts, routingConflictEdges } from "./route-conflicts.js";
import type { screenDrawing, Policy, Reason } from "./screen-drawing.js";
import { newRoutingDefects } from "./routing-defects.js";
import { distinctHintDefects } from "./hint-defects.js";
import type { CrossingRefusal } from "./same-rank-outcome.js";
import type { RouteDrawings } from "./route-drawings.js";
import type { DrawingFacts } from "./route-facts.js";

function addsHard(decision: { reasons: Reason[] }, preferred: boolean) {
  return preferred && decision.reasons.some(({ rule }) => rule === "hard");
}

export type Decision = ReturnType<typeof screenDrawing>;
type References = readonly [DrawingFacts, DrawingFacts];

interface Inspection {
  policy: Policy;
  rawRefs: References;
  annotations: Policy;
  refined: false | undefined | References;
  preferred: boolean;
  describe?: (
    after: DrawingFacts,
    references: References,
    decision: Decision,
  ) => NonNullable<CrossingRefusal["defects"]>;
}

export function inspectCandidate(
  after: ReturnType<RouteDrawings["draw"]>,
  inspection: Inspection,
  refusal?: CrossingRefusal,
) {
  const { policy, rawRefs, annotations, refined, preferred, describe } =
    inspection;
  const raw = newRoutingDefects(policy, rawRefs, after.raw);
  const conflicts = new Set(routingConflictEdges(raw, after.raw.map));
  const final = refined ? after.refined() : undefined;
  const narrower =
    final && refined
      ? newRoutingDefects(annotations, refined, final)
      : undefined;
  if (narrower)
    for (const id of routingConflictEdges(narrower, final!.map))
      conflicts.add(id);
  const safe = raw.safe && (narrower?.safe ?? true);
  if (refusal && !safe) {
    if (addsHard(raw, preferred) || (narrower && addsHard(narrower, preferred)))
      refusal.addsHardDefects = true;
    if (raw.crossingRefs)
      refusal.crossing = crossingConflicts(
        after.raw,
        raw.crossingRefs,
        conflicts,
      );
    if (describe) {
      refusal.defects = distinctHintDefects(
        describe(after.raw, rawRefs, raw),
        narrower && refined ? describe(final!, refined, narrower) : [],
      );
    }
  }
  return safe || conflicts.size ? [...conflicts] : null;
}
