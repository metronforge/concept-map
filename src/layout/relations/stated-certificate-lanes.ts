import type { Axis } from "./stated-rows.js";
import type { AxisModel, CertificateRow, StatedInput } from "./stated-types.js";
import { rankAxisOf } from "./stated-types.js";

const group = "declared-lane-order";

export const weakLaneCertificate = (row: CertificateRow) =>
  row.id.startsWith(group + "#");

/** Independently replay the source hull order. The empty bands and the
 * engine's margins do not appear in these detached certificate rows. */
export function declaredLaneCertificate(
  model: AxisModel,
  input: StatedInput,
  axis: Axis,
): void {
  if (axis !== rankAxisOf(input)) return;
  let index = 0;
  for (const [j, later] of input.lanes.entries())
    for (const earlier of input.lanes.slice(0, j))
      for (const from of earlier.nodes)
        for (const to of later.nodes) {
          const id = `${group}#${index++}`;
          model.system.relations.push({
            id,
            from,
            to,
            kind: "minimum",
            gap: 0,
            size: from,
          });
          model.relationOrigins.set(id, {
            path: `lanes.${later.id}`,
            axis,
            role: "separation",
            origin: "structural",
            tier: "contractual",
            strength: "required",
          });
        }
}
