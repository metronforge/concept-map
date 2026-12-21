import { expect, test } from "vitest";
import { annotationPolicy } from "../../../src/layout/drawing-constraints.js";
import { inspectorPolicy } from "../../../src/layout/inspect-routes.js";
import { freeRepairs } from "../../../src/layout/place-free.js";
import { screenDrawing } from "../../../src/layout/screen-drawing.js";
import { repairFixture } from "./repair-fixture.js";

test("only the full placement gives up its crossing bound for a required free arrow", () => {
  const { source, target, routes } = repairFixture();
  source.layout = {
    hints: [
      { kind: "free", edge: "ac", strength: "required" },
      { kind: "free", edge: "bd", strength: "preferred" },
    ],
  };
  const { draw } = routes(target);
  const full = draw(target);
  const incumbent = draw(structuredClone(target));
  const crossed = structuredClone(target);
  crossed.edges.ac.points = [
    [30, 36],
    [30, 70],
    [380, 70],
    [380, 260],
    [30, 260],
    [30, 236],
  ];
  const candidate = draw(crossed);
  const policy = {
    ...inspectorPolicy(source),
    crossingRepairs: freeRepairs(full.raw, new Set(["ac", "bd"])),
  };
  const exempt = {
    rule: "exempt",
    ids: ["constraint:layout.hints[0]: free (ac)"],
  };
  const crossings = { rule: "crossings", ids: ["crossings"] };
  expect(screenDrawing(candidate.raw, [full.raw], policy)).toMatchObject({
    safe: true,
    reasons: [exempt],
  });
  expect(
    screenDrawing(
      candidate.refined(),
      [full.refined(), incumbent.refined()],
      annotationPolicy(policy),
    ),
  ).toMatchObject({ safe: false, reasons: [exempt, crossings] });
  expect(
    screenDrawing(candidate.raw, [full.raw], {
      ...policy,
      crossingRepairs: freeRepairs(full.raw, new Set(["bd"])),
    }),
  ).toMatchObject({ safe: false, reasons: [crossings] });
});
