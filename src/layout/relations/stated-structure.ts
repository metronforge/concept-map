import { EMPTY_LANE_EXTENT } from "../lane-policy.js";
import type { RowOrigin } from "./stated-rows.js";
import type { ModelOptions, Parts } from "./stated-parts.js";
import { add } from "./stated-parts.js";
import { rankAxisOf } from "./stated-types.js";
import { gridUp } from "./space.js";

const structural = (
  o: ModelOptions,
  path: string,
  role: RowOrigin["role"],
): RowOrigin => ({
  path,
  axis: o.axis,
  role,
  origin: "structural",
  tier: "contractual",
  strength: "required",
});

/** Same-rank groups keep equal leading edges on the rank axis. */
function addSameRank(parts: Parts, o: ModelOptions): void {
  for (const group of o.input.sameRank) {
    if (!o.engine && !o.authoredSelection && group.strength !== "required")
      continue;
    group.nodes.slice(1).forEach((node, k) =>
      add(
        parts,
        {
          id: `${group.path}#${k}`,
          from: group.nodes[0],
          to: node,
          kind: "equal",
          gap: 0,
        },
        {
          path: group.path,
          axis: o.axis,
          role: "same-rank",
          origin: "authored",
          strength: group.strength,
          tier: group.strength === "required" ? "contractual" : "conditional",
        },
      ),
    );
  }
}

/** Source lanes cannot overlap; engine padding is a conditional choice. */
function addLanePair(
  parts: Parts,
  o: ModelOptions,
  lane: ModelOptions["input"]["lanes"][number],
  next: ModelOptions["input"]["lanes"][number],
  empty: ModelOptions["input"]["lanes"],
): void {
  const minimum = empty.length * EMPTY_LANE_EXTENT;
  const path = `lanes.${empty.at(-1)?.id ?? next.id}`;
  const margin = gridUp(lane.trail + next.lead);
  const padded = o.engine && margin > minimum;
  for (const u of lane.nodes)
    for (const v of next.nodes) {
      const id = `lane:${lane.id}:${u}:${next.id}:${v}`;
      const conditional = padded && !o.deferred.has(id);
      add(
        parts,
        {
          id,
          from: u,
          to: v,
          kind: "minimum",
          gap: conditional ? margin : minimum,
          size: u,
        },
        conditional
          ? {
              ...structural(o, path, "separation"),
              origin: "engine",
              strength: "preferred",
              tier: "conditional",
            }
          : structural(o, path, "separation"),
      );
    }
}

function addLanes(parts: Parts, o: ModelOptions): void {
  o.input.lanes.forEach((lane, l) => {
    o.input.lanes.slice(l + 1).forEach((next, k) =>
      addLanePair(
        parts,
        o,
        lane,
        next,
        o.input.lanes
          .slice(l + 1, l + 1 + k)
          .filter((band) => !band.nodes.length),
      ),
    );
  });
}

export function addStructure(parts: Parts, o: ModelOptions): void {
  // Lanes are bands ordered along the rank axis, like same-rank groups.
  if (o.axis !== rankAxisOf(o.input)) return;
  addSameRank(parts, o);
  addLanes(parts, o);
}
