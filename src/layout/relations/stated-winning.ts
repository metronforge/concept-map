import { account, allocation, useBudget } from "../math/affine-account.js";
import type { Budget } from "../math/budget.js";
import type { Scope } from "../math/scope.js";
import type { LayoutResult } from "../types.js";
import { normalizeRelations } from "../math/normalize.js";
import { exactTicks } from "../math/space.js";
import { conditional } from "./stated-conditional-rows.js";
import { ORIGIN } from "./stated-model.js";
import type { Box, StatedInput, WinningAxis } from "./stated-types.js";

interface MembershipOwner {
  readonly budget: Budget;
  membership(
    scope: Scope,
    boxes: LayoutResult["nodes"],
  ): { release(): void } | undefined;
}

/** Check both actual winning conditions as sparse predicates of the final
 * point in the expected invocation. Only P can check original membership. */
export function winningAxes(
  authority: MembershipOwner,
  parent: Scope,
): (
  axes: readonly WinningAxis[],
  boxes: Readonly<Record<string, Box>>,
  frame?: readonly [number, number],
) => boolean {
  const { budget } = authority;
  return (axes, boxes, frame = [0, 0]) =>
    account(() => {
      if (axes.length !== 2 || axes[0]!.axis === axes[1]!.axis) return false;
      for (const axis of axes) {
        const index = axis.axis === "x" ? 0 : 1;
        const shift = exactTicks(frame[index]);
        if (
          shift === undefined ||
          !checkAxis(budget, axis, boxes, shift, index)
        )
          return false;
      }
      const claim = authority.membership(
        parent,
        boxes as LayoutResult["nodes"],
      );
      if (!claim) return false;
      claim.release();
      return true;
    }) === true;
}

function checkAxis(
  budget: Budget,
  { model }: WinningAxis,
  boxes: Record<string, Box>,
  shift: bigint,
  index: 0 | 1,
) {
  const { system } = model;
  const slots =
    14n * BigInt(system.relations.length + system.anchors.length) +
    7n * BigInt(system.variables.length) +
    4n;
  const lease = allocation(budget, slots);
  try {
    useBudget(() => budget.charge({ work: Number(slots) }));
    const graph = normalizeRelations(system);
    const point = [
      0n,
      ...graph.variables.map((id) =>
        localCoordinate(budget, id, boxes[id], index, shift),
      ),
    ];
    for (const { source, from, to, weight } of graph.edges) {
      useBudget(() => budget.charge({ work: 1 }));
      const origin = model.relationOrigins.get(source.id);
      if (!conditional(model, origin, source.id)) continue;
      const a = point[from],
        b = point[to];
      if (a === undefined || b === undefined) return false;
      useBudget(() => budget.arithmetic(55, 56n, 1));
      if (b - a < BigInt(weight)) return false;
    }
    return true;
  } finally {
    lease.release();
  }
}

function localCoordinate(
  budget: Budget,
  id: string,
  box: Box | undefined,
  index: 0 | 1,
  shift: bigint,
) {
  if (id === ORIGIN) return 0n;
  const ticket = box && exactTicks(box[index]);
  if (ticket === undefined || shift === 0n) return ticket;
  // Signed JS-safe ticks need at most 54 bits, their difference 55.
  useBudget(() => budget.arithmetic(54, 55n, 1));
  return ticket - shift;
}

/** Own the application diagnostic and erase the temporary axis replay input. */
export function acceptWinning(
  authority: MembershipOwner,
  parent: Scope,
): NonNullable<StatedInput["acceptWinning"]> {
  const check = winningAxes(authority, parent);
  return ({ boxes, winning, frame }, axis) =>
    winning && check(winning, boxes, frame)
      ? { status: "placed", boxes }
      : {
          status: "undecided",
          axis,
          reason: "winning conditional placement did not check",
        };
}
