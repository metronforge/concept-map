import { expect, test } from "vitest";
import { finishMeasuredSketch } from "@src/layout/finish-sketch-request.js";
import { sketchChoices } from "@src/layout/finish-sketch.js";
import { undoneDecisions } from "@src/layout/final-drawing.js";
import { inspectRoutes } from "@src/layout/inspect-routes.js";
import { routeDrawings } from "@src/layout/route-drawings.js";
import { fontTableMeasurer } from "@src/layout/measure.js";
import type { LayoutResult } from "@src/layout/types.js";
import { routingFixture } from "./same-rank-routing-fixture.js";

test("the final sketch still checks text after a later route wins", () => {
  const { source, graph, problem, original, resolve } = routingFixture(
    [],
    false,
    0,
  );
  source.scenarios[0].nodeLabels = { c: "Overflow" };
  const active = {
    name: "measured",
    measure: (text: string) => ({
      width: text === "Overflow" ? 110 : 10,
      height: 10,
      ascent: 8,
    }),
  };
  const routes = routeDrawings(source, graph, original, active, {
    widthEm: 39,
    measurer: fontTableMeasurer,
  });
  const publish = (result: LayoutResult) => {
    const raw = resolve(result);
    return { raw, resolved: raw };
  };
  // The rectangle clears ab, but the scenario text reaches across its path.
  const hit = structuredClone(original);
  hit.nodes.c[1] = 68;
  expect(inspectRoutes(routes, original)(hit)).toEqual([]);
  routes.winners.push(["relations", hit]);
  const { resolved } = finishMeasuredSketch(
    { ...routes, publish },
    { problem, original, preserveAttachments: true },
    publish(hit),
    fontTableMeasurer,
    39,
  );
  expect(resolved.nodes.c.box).toEqual(resolve(original).nodes.c.box);
  expect(undoneDecisions.get(resolved)).toEqual(["relations"]);
  expect(sketchChoices.get(resolved)).toEqual({
    variant: "existing",
    reason: "engine-screen",
  });
});
