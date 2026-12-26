import {
  pairId,
  withoutLabels,
  type DrawingFacts,
  type PairFact,
} from "./route-facts.js";
import type { Policy, Reason } from "./drawing-policy.js";
import type { Contact } from "./stages/quality.js";
import { isVisitContact } from "./stages/visit-contacts.js";
import { brokenConstraints, screenCrossings } from "./drawing-constraints.js";
export { brokenConstraints, type Policy, type Reason };

interface Decision {
  safe: boolean;
  reasons: Reason[];
  contacts: Contact[];
  conflicts: string[];
  crossingRefs?: DrawingFacts[];
}

export const routingPolicy: Policy = {
  kinds: ["contact", "overlap", "route"],
  tolerance: 0.1,
  allowance: (c) => c.uncertainty ?? 0,
  panel: true,
};

// Occupied-node comparisons historically group repeated passes by step.
const key = (pair: PairFact) =>
  pair.kind === "ink"
    ? pairId(
        "ink",
        pair.contact.a,
        pair.contact.b.replace(/^repeat:(\d+):\d+:/, "repeat:$1:"),
      )
    : pair.id;

function deepest(facts: DrawingFacts, { kinds, pinned, pairs }: Policy) {
  const out = new Map<string, PairFact>();
  for (const pair of pairs?.(facts) ?? facts.pairs) {
    const { contact: c } = pair;
    if (
      c.band !== "defect" ||
      !kinds.includes(pair.kind) ||
      isVisitContact(c) ||
      (pinned?.has(c.a) && pinned.has(c.b))
    )
      continue;
    const id = key(pair);
    const was = out.get(id);
    if (!was || pair.depth > was.depth) out.set(id, pair);
  }
  return out;
}

type Pairs = Map<string, PairFact>;

function total(pairs: Pairs, panel: DrawingFacts["panelPairs"]) {
  let sum = 0;
  for (const pair of pairs.values()) {
    if (panel?.has(pair.id)) continue;
    // A detached end is enforced by identity only, with zero contact depth.
    if (pair.contact.gap < 0) sum += Math.max(0, pair.depth);
  }
  return sum;
}

interface Reference {
  pairs: Pairs;
  grew: PairFact[];
  budget: number;
}

function comparePair(
  id: string,
  pair: PairFact,
  prior: Reference[],
  panel: DrawingFacts["panelPairs"],
  { tolerance, allowance }: Policy,
) {
  let rule: Reason["rule"] | undefined;
  const own = panel?.has(id);
  for (const ref of prior) {
    const was = ref.pairs.get(id);
    if (!was) return "new";
    if (own) {
      if (pair.depth > was.depth) rule = "exempt";
      continue;
    }
    const margin = tolerance + allowance(was.contact) + allowance(pair.contact);
    if (pair.kind !== "ink" && pair.contact.gap < was.contact.gap - margin)
      rule = "deeper";
    if (pair.contact.gap < 0 && pair.depth > Math.max(0, was.depth)) {
      ref.grew.push(pair);
      ref.budget = Math.max(ref.budget, margin);
    }
  }
  return rule;
}

function rejectedPairs(
  candidate: DrawingFacts,
  references: readonly DrawingFacts[],
  policy: Policy,
  reasons: Reason[],
) {
  const pairs = deepest(candidate, policy);
  const panel = policy.panel ? candidate.panelPairs : undefined;
  const prior: Reference[] = references.map((f) => ({
    pairs: deepest(f, policy),
    grew: [],
    budget: policy.tolerance,
  }));
  const contacts: Contact[] = [];
  for (const [id, pair] of pairs) {
    const rule = comparePair(id, pair, prior, panel, policy);
    if (rule) {
      reasons.push({ rule, ids: [pair.id] });
      if (rule !== "exempt") contacts.push(pair.contact);
    }
  }
  // A single routing pair already has the policy's depth test above.
  // For a sum use unrounded depths and the largest applicable margin once.
  if (!contacts.length)
    for (const ref of prior) {
      if (
        (pairs.size > 1 || ref.grew[0]?.kind === "ink") &&
        total(pairs, panel) > total(ref.pairs, panel) + ref.budget
      ) {
        reasons.push({ rule: "total", ids: ref.grew.map((p) => p.id) });
        return ref.grew.map((p) => p.contact);
      }
    }
  return contacts;
}

function screenedCrossings(
  candidate: DrawingFacts,
  references: readonly [DrawingFacts, ...DrawingFacts[]],
  policy: Policy,
  reasons: Reason[],
) {
  const order = policy.hard
    ? policy.hard(candidate) -
      policy.hard(policy.hardReference ?? references[0])
    : 0;
  if (order > 0) reasons.push({ rule: "hard", ids: ["hard"] });
  return policy.crossings && order === 0
    ? screenCrossings(candidate, references, policy, reasons)
    : undefined;
}

function screenViewport(
  candidate: DrawingFacts,
  references: readonly DrawingFacts[],
  policy: Policy,
  reasons: Reason[],
) {
  if (policy.viewport)
    for (const id of candidate.viewport!)
      if (references.some((r) => !r.viewport!.includes(id)))
        reasons.push({ rule: "new", ids: [id] });
}

/** References are independent. A failure against any one rejects the drawing. */
export function screenDrawing(
  candidate: DrawingFacts,
  references: readonly [DrawingFacts, ...DrawingFacts[]],
  policy: Policy,
): Decision {
  const reasons: Reason[] = [];
  const contacts = rejectedPairs(candidate, references, policy, reasons);
  if (!contacts.length && reasons.some((r) => r.rule === "exempt")) {
    const [first, ...rest] = references;
    const visible = screenDrawing(
      withoutLabels(candidate),
      [withoutLabels(first), ...rest.map(withoutLabels)],
      { ...policy, panel: false },
    );
    visible.reasons.unshift(...reasons);
    return visible;
  }
  screenViewport(candidate, references, policy, reasons);
  const crossingRefs = screenedCrossings(
    candidate,
    references,
    policy,
    reasons,
  );
  const conflicts = new Set(policy.conflictIds?.(contacts, candidate.map));
  for (const { id, verdict } of brokenConstraints(candidate, policy)) {
    reasons.push({ rule: "constraint", ids: [id] });
    if (verdict.kind === "pin") conflicts.add(`node:${verdict.node}`);
    else conflicts.add(verdict.kind === "side" ? verdict.edge : id);
  }
  return {
    safe: reasons.every((r) => r.rule === "exempt"),
    reasons,
    contacts,
    crossingRefs,
    conflicts: [...conflicts],
  };
}
