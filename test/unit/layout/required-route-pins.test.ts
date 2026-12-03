import { expect, test } from "vitest";
import { createRouteInspector } from "../../../src/layout/inspect-routes.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import { chooseRoute } from "../../../src/layout/route/choose-route.js";
import { routingFixture } from "./same-rank-routing-fixture.js";

for (const strength of ["required", "preferred"] as const)
  for (const widthEm of [undefined, 39])
    test(`${strength} pin at ${widthEm ?? "natural"} width: inspect an isolated box before route selection`, () => {
      const f = routingFixture([]);
      f.source.layout = {
        hints: [{ kind: "pin", node: "s", at: [30, 518], strength }],
      };
      const candidate = structuredClone(f.original);
      // No arrow touches s, so route contacts cannot reveal this broken pin.
      candidate.nodes.s[0] += 40;
      const saved = structuredClone(candidate);
      const inspect = createRouteInspector(
        f.source,
        f.graph,
        f.original,
        fontTableMeasurer,
        widthEm === undefined
          ? undefined
          : { measurer: fontTableMeasurer, widthEm },
      );
      expect(inspect(candidate)).toEqual(
        strength === "required" ? ["node:s"] : [],
      );
      const chosen = chooseRoute(candidate, () => f.original, inspect);
      expect(chosen.conflicts).toEqual([]);
      expect(chosen.result).toBe(
        strength === "required" ? f.original : candidate,
      );
      expect(candidate).toEqual(saved);
    });
