import { expect, test } from "vitest";
import { routeChannel } from "../../src/layout/route/channel.js";
import { channelPort } from "../../src/layout/route/channel-port.js";
import type { LayoutBox, LayoutPoint } from "../../src/layout/types.js";

function between(b: LayoutBox, box: LayoutBox, extent: LayoutBox) {
  const a: LayoutBox = [0, 0, 10, 10];
  const ends = [
    { id: "a", box: a },
    { id: "b", box: b },
  ];
  const edge = {
    id: "ab",
    from: channelPort("a", a, "bottom"),
    to: channelPort("b", b, "top"),
  };
  const viewBox: LayoutPoint = [30, 90];
  const problem = {
    viewBox,
    nodes: [...ends, { id: "c", box }],
    edges: [edge],
  };
  const obstacles = () => [...ends, { id: "c", box: extent }];
  return {
    withoutText: routeChannel(problem)[0].points,
    withText: routeChannel({ ...problem, obstacles })[0].points,
  };
}

test("unrelated text leaves the bend between two clear ports in place", () => {
  const { withoutText, withText } = between(
    [2, 70, 10, 10],
    [20, 20, 10, 10],
    [20, 14, 10, 25],
  );
  expect(withoutText).toHaveLength(4);
  expect(withText).toEqual(withoutText);
});

test("a gap beside text is usable even if it contains no original midline", () => {
  const { withText } = between(
    [0, 70, 10, 10],
    [0, 30, 10, 10],
    [0, 30, 28, 10],
  );
  expect(withText?.[0]).toEqual([5, 10]);
  expect(withText?.at(-1)).toEqual([5, 70]);
  expect(withText?.some(([x]) => x > 28 && x <= 30)).toBe(true);
});
