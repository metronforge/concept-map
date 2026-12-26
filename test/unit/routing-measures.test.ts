import { describe, expect, it } from "vitest";
import { routingGeometry } from "../../scripts/routing/geometry.mjs";

const edge = (path: string, from = "a", to = "b") => ({ path, from, to });

describe("routing score geometry", () => {
  it("counts opposite arrows sharing a line beyond the two short stubs", () => {
    expect(
      routingGeometry({
        there: edge("M0,0 L50,0"),
        back: edge("M50,0 L25,0 L0,0", "b", "a"),
      }),
    ).toEqual({ slanted: 0, bends: 0, overlaid: 18 });
  });

  it("ignores a shared terminal stub, but not a common line away from it", () => {
    expect(
      routingGeometry({
        a: edge("M0,0 L12,0 L12,30 L40,30"),
        b: edge("M0,0 L12,0 L12,30 L50,30 L50,40", "a", "c"),
      }),
    ).toEqual({ slanted: 0, bends: 5, overlaid: 58 });
  });

  it("counts slanted stretches, leaving out crossings and parallel lines", () => {
    expect(
      routingGeometry({
        a: edge("M0,0 L20,20 L40,40 L60,40"),
        b: edge("M0,40 L40,0", "c", "d"),
        c: edge("M0,1 L20,21", "e", "f"),
      }),
    ).toEqual({ slanted: 3, bends: 1, overlaid: 0 });
  });
});
