import { expect, test } from "vitest";
import { drawing } from "./same-rank-fixture";
import { check } from "../../../src/layout/index";
import { LayoutHints } from "../../../src/schema/hints";
import { resolvedFixture } from "../fixtures/map";

test("pin verdicts use box centres and report preferred distance", () => {
  const map = resolvedFixture();
  map.layout = {
    hints: [
      { kind: "pin", node: "a", at: [35, 25], strength: "required" },
      { kind: "pin", node: "b", at: [13, 115], strength: "preferred" },
    ],
  };
  const verdicts = check(map, map).constraints.filter((c) => c.kind === "pin");
  expect(verdicts[0]).toMatchObject({ kind: "pin", holds: true });
  expect(verdicts[1]).toMatchObject({ kind: "pin", holds: null });
  expect(verdicts[1].message).toContain("22");
  map.layout.hints[0].at = [36, 25];
  expect(
    check(map, map).constraints.find((c) => c.kind === "pin"),
  ).toMatchObject({
    holds: false,
  });
});

for (const direction of ["down", "right"] as const) {
  test(`${direction}: check finds broken sketch ranks from geometry alone`, () => {
    const map = drawing(direction);
    const rank = direction === "right" ? 0 : 1;
    map.layout = LayoutHints.parse({
      hints: [
        {
          kind: "pin",
          node: "a",
          at: direction === "down" ? [35, 25] : [25, 35],
        },
        {
          kind: "pin",
          node: "b",
          at: direction === "down" ? [135, 25] : [25, 135],
          strength: "preferred",
        },
      ],
    });
    const pins = () =>
      check(map, map).constraints.filter((c) => c.kind === "pin");
    expect(pins().map((pin) => pin.holds)).toEqual([null, null]);
    // Shared ranks use leading edges even when box sizes differ.
    map.nodes.b.box[rank] += 100;
    expect(pins().map((pin) => pin.holds)).toEqual([false, false]);
    // Required pins are exact positions, not members of a preferred rank.
    map.layout.hints[1].strength = "required";
    expect(pins()[0].holds).toBeNull();
    map.layout.hints[1].strength = "preferred";
    // Rank membership follows the sketch's 1/64 grid, not raw equality.
    map.layout.hints[1].at[rank] += 1 / 256;
    expect(pins().map((pin) => pin.holds)).toEqual([false, false]);
    map.layout.hints[1].at[rank] += 1 / 64;
    expect(pins().map((pin) => pin.holds)).toEqual([null, null]);
    map.layout.hints[1].at[rank] = map.layout.hints[0].at[rank];
    delete (map.nodes as Partial<typeof map.nodes>).b;
    expect(pins().map((pin) => pin.holds)).toEqual([false, false]);
  });
}

for (const direction of ["down", "right"] as const) {
  test(`${direction}: check reports reversed and collapsed sketch order`, () => {
    const map = drawing(direction);
    const cross = direction === "down" ? 0 : 1;
    const rank = 1 - cross;
    map.layout = LayoutHints.parse({
      hints: [
        { kind: "pin", node: "a", at: [35, 25] },
        { kind: "pin", node: "b", at: [135, 25], strength: "preferred" },
      ],
    });
    if (direction === "right")
      for (const pin of map.layout.hints) pin.at.reverse();
    const verdicts = () =>
      check(map, map).constraints.filter((c) => c.kind === "pin");
    expect(verdicts().map((pin) => pin.holds)).toEqual([null, null]);
    // Leading-edge order, like the sketch relation, ignores unequal box sizes.
    map.nodes.a.box[cross] = 110;
    expect(verdicts().map((pin) => pin.holds)).toEqual([false, false]);
    map.nodes.a.box[cross] = map.nodes.b.box[cross];
    expect(verdicts().map((pin) => pin.holds)).toEqual([false, false]);
    // Equal sketch cross positions do not request an order.
    map.layout.hints[1].at[cross] = map.layout.hints[0].at[cross];
    expect(verdicts().map((pin) => pin.holds)).toEqual([null, null]);
    map.layout.hints[1].at[cross] += 100;
    // Rank groups use rounded ticks; cross-axis order uses raw coordinates.
    map.layout.hints[1].at[rank] += 1 / 256;
    expect(verdicts().map((pin) => pin.holds)).toEqual([false, false]);
    map.layout.hints[1].at[rank] += 1 / 64;
    expect(verdicts().map((pin) => pin.holds)).toEqual([null, null]);
    map.layout.hints[1].at[rank] = map.layout.hints[0].at[rank];
    map.layout.hints[1].strength = "required";
    expect(verdicts()[0].holds).toBeNull();
  });
}
