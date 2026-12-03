import { expect, test } from "vitest";
import { createRouteInspector } from "../../../src/layout/inspect-routes.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import { chooseRoute } from "../../../src/layout/route/choose-route.js";
import { routingFixture } from "./same-rank-routing-fixture.js";

for (const end of ["from", "to"] as const)
  for (const strength of ["required", "preferred"] as const)
    test(`${strength} ${end}: independently inspect endpoint sides before selecting a route`, () => {
      const f = routingFixture([]);
      f.source.layout = {
        hints: [
          {
            kind: "side",
            edge: "ab",
            end,
            side: end === "from" ? "right" : "left",
            strength,
          },
        ],
      };
      const channel = structuredClone(f.original);
      // Clear routes with the wrong attachment: bottom of a or top of b.
      channel.edges.ab.points =
        end === "from"
          ? [
              [30, 36],
              [30, 138],
              [300, 138],
            ]
          : [
              [60, 18],
              [330, 18],
              [330, 120],
            ];
      const inspect = createRouteInspector(
        f.source,
        f.graph,
        f.original,
        fontTableMeasurer,
      );
      expect(inspect(channel)).toEqual(strength === "required" ? ["ab"] : []);
      const chosen = chooseRoute(channel, () => f.original, inspect);
      expect(chosen.conflicts).toEqual([]);
      expect(chosen.result).toBe(
        strength === "required" ? f.original : channel,
      );
    });
