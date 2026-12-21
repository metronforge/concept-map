import { expect, test } from "vitest";
import { statedProposal } from "@src/layout/stated-proposal.js";
import { routingFixture } from "./same-rank-routing-fixture.js";

test("relation routes keep measured dimensions when the proposal resizes a node", () => {
  const { problem, original } = routingFixture([]);
  original.nodes.a = [120, 80, 100, 70];
  expect(statedProposal(problem, original.nodes)?.boxes.a).toEqual([
    120, 80, 60, 36,
  ]);
});

test("relation routes require all the measured nodes and no substitutes", () => {
  const { problem, original } = routingFixture([]);
  delete original.nodes.c;
  expect(statedProposal(problem, original.nodes)).toBeUndefined();
  original.nodes.unmeasured = [0, 0, 60, 36];
  expect(statedProposal(problem, original.nodes)).toBeUndefined();
});
