import { expect, test } from "vitest";
import { checkPlacement, sketchReport } from "@src/layout/sketch-report.js";
import { check } from "@src/layout/stages/report.js";
import { placementHard } from "@src/layout/stages/visit-contacts.js";
import { routingFixture } from "./same-rank-routing-fixture.js";

// A shared segment belongs in the public report. It contributes nothing
// to the hard count used by either sketch decision.
test("sketch placement and final scoring agree with the full report on shared arrows", () => {
  const { source, before } = routingFixture([]);
  source.edges.st = { ...source.edges.ab, from: "s", to: "t" };
  before.edges.st = { ...source.edges.st, path: "M46 516 V154 H226 V734 H416" };
  const full = check(source, before);
  expect(full.lines.shared).toHaveLength(1);
  const scored = sketchReport(source, before);
  expect(scored.crossings).toEqual(full.crossings);
  for (const report of [checkPlacement(source, before, {}), scored]) {
    expect(report.lines.shared).toEqual([]);
    expect(report.lines.boxes).toEqual(full.lines.boxes);
    expect(placementHard(report)).toBe(placementHard(full));
  }
});
