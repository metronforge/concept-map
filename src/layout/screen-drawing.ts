import {
  pairId,
  panelExemptions,
  withoutLabels,
  type DrawingFacts,
  type PairFact,
} from "./route-facts.js";
import type { ConstraintVerdict } from "./problem.js";
import type { Contact } from "./stages/quality.js";
import { isVisitContact } from "./stages/visit-contacts.js";

export interface Reason {
  rule: "new" | "deeper" | "total" | "crossings" | "constraint" | "exempt";
  ids: string[];
}

interface Decision {
  safe: boolean;
  reasons: Reason[];
  contacts: Contact[];
  conflicts: string[];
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

// Occupied-node comparisons historically group repeated passes by step.
const key = (pair: PairFact) =>
  pair.kind === "ink"
    ? pairId(
        "ink",
        pair.contact.a,
        pair.contact.b.replace(/^repeat:(\d+):\d+:/, "repeat:$1:"),
      )
    : pair.id;

function deepest(facts: DrawingFacts, { kinds, pinned }: Policy) {
  const out = new Map<string, PairFact>();
  for (const pair of facts.pairs) {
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

function total(pairs: Pairs, panel: ReturnType<typeof panelExemptions>) {
  let sum = 0;
  for (const pair of pairs.values()) {
    if (panel?.(pair)) continue;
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
  panel: ReturnType<typeof panelExemptions>,
  { tolerance, allowance }: Policy,
) {
  let rule: Reason["rule"] | undefined;
  for (const ref of prior) {
    const was = ref.pairs.get(id);
    if (!was) return "new";
    if (panel?.(pair)) {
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
  const panel = policy.panel ? panelExemptions(candidate, pairs) : undefined;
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

/** Only the candidate has to hold these. A broken reference can be repaired. */
export function brokenConstraints(facts: DrawingFacts, { constraint }: Policy) {
  return facts.constraints.filter(
    ({ verdict }) => verdict.strength === "required" && constraint?.(verdict),
  );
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
  for (const { id, verdict } of brokenConstraints(candidate, policy)) {
    reasons.push({ rule: "constraint", ids: [id] });
    if (verdict.kind === "pin") conflicts.add(`node:${verdict.node}`);
    else conflicts.add(verdict.kind === "side" ? verdict.edge : id);
  }
  return {
    safe: !reasons.length,
    reasons,
    contacts,
    conflicts: [...conflicts],
  };
}
