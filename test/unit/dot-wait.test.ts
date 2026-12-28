import { expect, test } from "vitest";
import { planFlow } from "../../src/model/flow";
import { retargetFlow } from "../../src/model/retarget-flow";
import { timeline } from "../../src/timeline/index";
import { resolvedFixture } from "./fixtures/map";

const geometry = { length: () => 60 };

for (const shape of ["circle", "diamond", "initial", "final"] as const)
  test(`waits at the top of the ${shape} outline without an outgoing arrow`, () => {
    const map = resolvedFixture();
    map.kinds = { symbol: { label: "Symbol", shape } };
    map.nodes.a.kind = "symbol";
    map.nodes.a.box = [10, 10, 30, 50];
    map.scenarios[0].flow!.pop();
    const plan = planFlow(map, 0, geometry);
    const at = [25, shape === "diamond" ? 10 : 20];
    expect(plan.segments).toEqual([
      { type: "pause", duration: 400, at },
      { type: "pause", duration: 280, at },
    ]);
  });

for (const reverse of [false, true]) {
  test(`an arrow first starts at departure without a jump, reverse=${reverse}`, () => {
    const map = resolvedFixture();
    const flow = map.scenarios[0].flow!;
    flow.shift();
    flow[0].reverse = reverse;
    flow[0].node = reverse ? "a" : "b";
    const plan = planFlow(map, 0, geometry);
    expect(plan.segments.map((s) => s.type)).toEqual([
      "pause",
      "travel",
      "pause",
    ]);
    expect(plan.segments[0]).toMatchObject({ at: [35, reverse ? 100 : 40] });
    const next = structuredClone(map);
    next.edges.ab.path = "M70 50 V110";
    expect(retargetFlow(plan, next, 0).segments[0]).toMatchObject({
      at: [70, reverse ? 110 : 50],
    });
  });

  test(`the clock and animation wait where the arrow leaves, reverse=${reverse}`, () => {
    const map = resolvedFixture();
    const flow = map.scenarios[0].flow!;
    flow[0].node = reverse ? "b" : "a";
    flow[1].node = reverse ? "a" : "b";
    flow[1].reverse = reverse;
    const plan = planFlow(map, 0, geometry);
    const clock = timeline(map, { view: "all" });
    const y = reverse ? 100 : 40;
    expect(plan.segments[0]).toMatchObject({ at: [35, y] });
    expect(clock.at(200).dot).toMatchObject({ x: 35, y });
    expect(clock.at(540).dot).toMatchObject({ x: 35, y });
    expect(clock.at(790).dot).toMatchObject({ x: 35, y: 70 });
    expect(clock.at(950).dot).toMatchObject({ x: 35, y: reverse ? 40 : 100 });
  });
}

test("a repeated node keeps its arrival even before a different departure", () => {
  const map = resolvedFixture();
  map.edges.ba = { from: "b", to: "a", path: "M60 115 V25" };
  const flow = map.scenarios[0].flow!;
  flow.push(
    { node: "b", step: "end", log: [] },
    { node: "a", edge: "ba", step: "end", log: [] },
  );
  const plan = planFlow(map, 0, geometry);
  expect(plan.segments[plan.hops[2].segment]).toMatchObject({ at: [35, 100] });
  expect(plan.segments.filter((s) => s.type === "jump")).toEqual([
    { type: "jump", from: [35, 100], to: [60, 115], duration: 120 },
  ]);
});

test("a later node without an arrow waits at its next departure", () => {
  const map = resolvedFixture();
  const flow = map.scenarios[0].flow!;
  flow.unshift({ node: "b", step: "start", log: [] });
  const plan = planFlow(map, 0, geometry);
  expect(plan.segments[plan.hops[1].segment]).toMatchObject({ at: [35, 40] });
  const next = structuredClone(map);
  next.edges.ab.path = "M60 25 L35 100";
  const moved = retargetFlow(plan, next, 0);
  expect(moved.segments[plan.hops[1].segment]).toMatchObject({ at: [60, 25] });
  expect(moved.hops).toEqual(plan.hops);
});
