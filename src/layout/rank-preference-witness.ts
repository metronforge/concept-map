import { ResultRejectedError } from "./errors.js";
import type { StorageLease } from "./math/budget.js";
import { expectProof } from "./math/proof-context.js";
import { inspectClaim, verify } from "./math/proof.js";
import type { CheckedClaim } from "./math/proof-receipt.js";
import type { Scope } from "./math/scope.js";
import { exactTicks, gridNearest } from "./relations/space.js";
import type { StatedSourceAuthority } from "./stated-source-authority.js";
import type { LayoutResult } from "./types.js";

function rankPoint(authority: StatedSourceAuthority, result: LayoutResult) {
  const point = [];
  const { nodes } = authority.compiled.measurement;
  if (nodes.length !== Object.keys(result.nodes).length) return;
  for (const { id, attachment } of nodes) {
    const box = result.nodes[id];
    if (!box || box[2] !== attachment[0] || box[3] !== attachment[1]) return;
    for (const axis of [0, 1] as const) {
      const numerator = exactTicks(box[axis]);
      if (numerator === undefined) return;
      point.push({ numerator, denominator: 1n });
    }
  }
  return point;
}

export function checkedPoint(
  authority: StatedSourceAuthority,
  scope: Scope,
  result: LayoutResult,
) {
  const { budget } = authority;
  const slots = 7 * authority.compiled.measurement.nodes.length;
  if (budget.charge({ work: slots }).kind !== "allowed") return;
  const owned = budget.allocate(slots);
  if (owned.kind !== "allowed") return;
  try {
    const point = rankPoint(authority, result);
    if (!point) return;
    const proof = verify(
      expectProof(scope, "nonempty"),
      { scope, rule: "membership", point },
      budget,
    );
    if (proof.kind === "checked") return proof.claim;
  } finally {
    owned.value.release();
  }
}
export function rejectRankSelection(placer: string): never {
  throw new ResultRejectedError({
    placer,
    constraint: "sameRank",
    message: "The same-rank selection did not produce a checked placement",
  });
}

/** Check the final geometry against the immutable replayed point, even when
 * the router returned the same object. */
export function matchesRankPoint(
  authority: StatedSourceAuthority,
  scope: Scope,
  receipt: CheckedClaim,
  result: LayoutResult,
): boolean {
  const { nodes } = authority.compiled.measurement;
  const { budget } = authority;
  if (
    receipt.expected.scope !== scope ||
    budget.charge({ work: 5 * nodes.length }).kind !== "allowed"
  )
    return false;
  const evidence = inspectClaim(receipt);
  if (
    evidence?.kind !== "member" ||
    nodes.length !== Object.keys(result.nodes).length
  )
    return false;
  return nodes.every(({ id, attachment }, i) => {
    const box = result.nodes[id];
    return (
      box?.[2] === attachment[0] &&
      box[3] === attachment[1] &&
      ([0, 1] as const).every((axis) => {
        const point = evidence.point[2 * i + axis];
        return (
          point?.denominator === 1n && exactTicks(box[axis]) === point.numerator
        );
      })
    );
  });
}

export function gridBase(
  budget: StatedSourceAuthority["budget"],
  held: StorageLease[],
  placer: string,
) {
  return (nodes: LayoutResult["nodes"]): LayoutResult["nodes"] => {
    const count = Object.keys(nodes).length;
    if (budget.charge({ work: 5 * count }).kind !== "allowed")
      return rejectRankSelection(placer);
    if (
      Object.values(nodes).every(
        ([x, y]) => exactTicks(x) !== undefined && exactTicks(y) !== undefined,
      )
    )
      return nodes;
    const lease = budget.allocate(5 * count);
    if (lease.kind !== "allowed") return rejectRankSelection(placer);
    held.push(lease.value);
    return Object.fromEntries(
      Object.entries(nodes).map(([id, [x, y, w, h]]) => [
        id,
        [gridNearest(x), gridNearest(y), w, h],
      ]),
    );
  };
}
