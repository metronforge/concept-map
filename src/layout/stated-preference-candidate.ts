import { inspectClaim } from "./math/proof.js";
import type { Scope } from "./math/scope.js";
import type { Route } from "./relation-selection.js";
import type { Ports } from "./policy/relation-port.js";
import type { StatedSourceAuthority } from "./stated-source-authority.js";
import type { LayoutBox, LayoutResult } from "./types.js";

export type Receipt = NonNullable<
  ReturnType<StatedSourceAuthority["membership"]>
>;
export type Candidate = {
  boxes: LayoutResult["nodes"];
  receipt: Receipt;
  path?: string;
  release(): void;
};

export function checkedCandidate(
  authority: StatedSourceAuthority,
  scope: Scope,
  boxes: Readonly<Record<string, Readonly<LayoutBox>>>,
  path: string | undefined,
  lifted?: Receipt,
) {
  const slots = 5 * Object.keys(boxes).length + 2;
  let receipt: Receipt | undefined = lifted;
  let storage:
    ReturnType<StatedSourceAuthority["budget"]["allocate"]> | undefined;
  let completed = false;
  try {
    if (authority.budget.charge({ work: slots }).kind !== "allowed") return;
    storage = authority.budget.allocate(slots);
    if (storage.kind !== "allowed") return;
    const owned = freezeBoxes(boxes);
    receipt ??= authority.membership(scope, owned);
    if (!receipt) return;
    const claim = receipt;
    const lease = storage.value;
    completed = true;
    return Object.freeze({
      boxes: owned,
      receipt: claim,
      path,
      release() {
        claim.release();
        lease.release();
      },
    });
  } finally {
    if (!completed) {
      receipt?.release();
      if (storage?.kind === "allowed") storage.value.release();
    }
  }
}

function freezeBoxes(
  boxes: Readonly<Record<string, Readonly<LayoutBox>>>,
): LayoutResult["nodes"] {
  return Object.freeze(
    Object.fromEntries(
      Object.entries(boxes).map(([id, box]) => {
        const copy = [...box] as LayoutBox;
        Object.freeze(copy);
        return [id, copy];
      }),
    ),
  );
}

export function sameBoxes(
  a: Readonly<Record<string, Readonly<LayoutBox>>>,
  b: Readonly<Record<string, Readonly<LayoutBox>>>,
) {
  const entries = Object.entries(a);
  return (
    entries.length === Object.keys(b).length &&
    entries.every(([id, box]) =>
      box.every((value, axis) => value === b[id]?.[axis]),
    )
  );
}

export function recordRoute(
  route: Route,
  conflicts: Map<string, readonly string[]>,
  routed: Map<Candidate, LayoutResult>,
): Ports<Candidate>["route"] {
  return ({ scope, candidate }, budget) => {
    if (
      budget.charge({ work: 5 * Object.keys(candidate.boxes).length }).kind !==
      "allowed"
    )
      return { kind: "timeout", scope, candidate };
    if (
      candidate.receipt.expected.scope !== scope ||
      !inspectClaim(candidate.receipt)
    )
      throw new TypeError(
        "The preference candidate lacks current membership evidence",
      );
    const { result, conflicts: refusal } = route(candidate.boxes);
    if (refusal.length) {
      conflicts.set(candidate.path ?? "", refusal);
      return { kind: "refused", scope, candidate };
    }
    if (
      !inspectClaim(candidate.receipt) ||
      !sameBoxes(candidate.boxes, result.nodes)
    )
      throw new TypeError(
        "Routing changed the preference point or expired its evidence",
      );
    routed.set(candidate, result);
    return { kind: "compatible", scope, candidate };
  };
}

/** Retire candidate and receipt ownership before a trial can drop its scope. */
export function candidateOwner() {
  const live = new Set<Candidate>();
  return {
    hold(candidate: Candidate) {
      live.add(candidate);
    },
    discard(candidate: Candidate) {
      if (live.delete(candidate)) candidate.release();
    },
    release() {
      for (const candidate of live) candidate.release();
      live.clear();
    },
  };
}
