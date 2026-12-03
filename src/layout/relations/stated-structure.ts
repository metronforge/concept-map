import type { RowOrigin } from "./stated-rows.js";
import type { ModelOptions, Parts } from "./stated-parts.js";
import { add } from "./stated-parts.js";
import { rankAxisOf } from "./stated-types.js";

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
    if (!o.engine && group.strength !== "required") continue;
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
function addLanes(parts: Parts, o: ModelOptions): void {
  o.input.lanes.forEach((lane, l) => {
    for (const next of o.input.lanes.slice(l + 1))
      for (const u of lane.nodes)
        for (const v of next.nodes)
          add(
            parts,
            {
              id: `lane:${lane.id}:${u}:${next.id}:${v}`,
              from: u,
              to: v,
              kind: "minimum",
              gap: o.engine ? Math.ceil((lane.trail + next.lead) * 64) / 64 : 0,
              size: u,
            },
            {
              ...structural(o, `lanes.${next.id}`, "separation"),
              ...(o.engine
                ? {
                    origin: "engine",
                    strength: "preferred",
                    tier: "conditional",
                  }
                : {}),
            },
          );
  });
}

export function addStructure(parts: Parts, o: ModelOptions): void {
  // Lanes are bands ordered along the rank axis, like same-rank groups.
  if (o.axis !== rankAxisOf(o.input)) return;
  addSameRank(parts, o);
  addLanes(parts, o);
}
