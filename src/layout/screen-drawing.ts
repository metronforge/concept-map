import { pairId, type DrawingFacts, type PairFact } from "./route-facts.js";
import type { ConstraintVerdict } from "./problem.js";
import type { Contact } from "./stages/quality.js";
import { isVisitContact } from "./stages/visit-contacts.js";

export interface Reason {
  rule: "new" | "deeper" | "crossings" | "constraint";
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
  conflictIds?: (
    contacts: readonly Contact[],
    map: DrawingFacts["map"],
  ) => string[];
}

export const routingPolicy: Policy = {
  kinds: ["contact", "overlap", "route"],
  tolerance: 0.1,
  allowance: (c) => c.uncertainty ?? 0,
  panel: true,
};

const labelSide = ({ contact }: PairFact) =>
  contact.a.startsWith("label:") || contact.b.startsWith("label:");

function enforced(facts: DrawingFacts, policy: Policy) {
  return facts.pairs.filter(
    ({ contact: c, kind }) =>
      c.band === "defect" &&
      !isVisitContact(c) &&
      policy.kinds.includes(kind) &&
      !(policy.pinned?.has(c.a) && policy.pinned.has(c.b)),
  );
}

// Occupied-node comparisons historically group repeated passes by step.
const key = (pair: PairFact) =>
  pair.kind === "ink"
    ? pairId(
        "ink",
        pair.contact.a,
        pair.contact.b.replace(/^repeat:(\d+):\d+:/, "repeat:$1:"),
      )
    : pair.id;

function deepest(facts: DrawingFacts, policy: Policy) {
  const out = new Map<string, Contact>();
  for (const pair of enforced(facts, policy)) {
    const id = key(pair);
    const was = out.get(id);
    if (!was || pair.contact.gap < was.gap) out.set(id, pair.contact);
  }
  return out;
}

function deeper(before: Contact, after: Contact, policy: Policy) {
  const allowance =
    policy.tolerance + policy.allowance(before) + policy.allowance(after);
  return after.gap < before.gap - allowance;
}

function rejectedPairs(
  candidate: DrawingFacts,
  references: readonly DrawingFacts[],
  policy: Policy,
  reasons: Reason[],
) {
  const pairs = enforced(candidate, policy);
  const prior = references.map((facts) => deepest(facts, policy));
  // Any arrow-text defect puts all labels in the panel. Only old pairs
  // with a label side are excused, even when that label covers another object.
  const panel = policy.panel && pairs.some(labelSide);
  const contacts: Contact[] = [];
  for (const pair of pairs) {
    const was = prior.map((list) => list.get(key(pair)));
    if (was.some((c) => !c)) reasons.push({ rule: "new", ids: [pair.id] });
    else if (
      pair.kind !== "ink" &&
      !(panel && labelSide(pair)) &&
      was.some((c) => deeper(c!, pair.contact, policy))
    )
      reasons.push({ rule: "deeper", ids: [pair.id] });
    else continue;
    contacts.push(pair.contact);
  }
  return contacts;
}

/** References are independent. A failure against any one rejects the drawing. */
export function screenDrawing(
  candidate: DrawingFacts,
  references: readonly [DrawingFacts, ...DrawingFacts[]],
  policy: Policy,
) {
  const reasons: Reason[] = [];
  const contacts = rejectedPairs(candidate, references, policy, reasons);
  if (policy.viewport)
    for (const id of candidate.viewport!)
      if (references.some((r) => !r.viewport!.includes(id)))
        reasons.push({ rule: "new", ids: [id] });
  if (
    policy.crossings &&
    references.some((r) => candidate.crossings! > r.crossings!)
  )
    reasons.push({ rule: "crossings", ids: ["crossings"] });
  const conflicts = new Set(policy.conflictIds?.(contacts, candidate.map));
  for (const { id, verdict } of candidate.constraints) {
    if (verdict.strength !== "required" || !policy.constraint?.(verdict))
      continue;
    reasons.push({ rule: "constraint", ids: [id] });
    if (verdict.kind === "pin") conflicts.add(`node:${verdict.node}`);
    if (verdict.kind === "side") conflicts.add(verdict.edge);
  }
  return {
    safe: !reasons.length,
    reasons,
    contacts,
    conflicts: [...conflicts],
  };
}
