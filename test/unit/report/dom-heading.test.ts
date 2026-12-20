import { expect, it } from "vitest";
import { headingMeasurer } from "../../../src/dom/headingMeasurer.js";

// Synthetic SVG metrics: real fonts are tested in the browser (CI).
function root() {
  const text = (x: number) => ({
    getBBox: () => ({ x, y: 8, width: 40, height: 12 }),
    ownerDocument: {
      defaultView: { getComputedStyle: () => ({ fontSize: "10.5px" }) },
    },
  });
  const group = (kind: string, id: string, x: number) => ({
    dataset: { [kind]: id },
    querySelector: () => text(x),
  });
  const groups: Record<string, unknown[]> = {
    "g.lane": [group("lane", "client", 16)],
    "g.frame": [group("frame", "outer", 50)],
  };
  return { querySelectorAll: (s: string) => groups[s] ?? [] } as never;
}

it("measures the drawn heading of the named lane or frame", () => {
  const measure = headingMeasurer(root());
  expect(measure({ kind: "lane", id: "client" })).toEqual({
    box: [16, 8, 40, 12],
    fontSize: 10.5,
    measurement: "measured",
    uncertainty: 10.5 / 64,
  });
  expect(measure({ kind: "frame", id: "outer" }).box[0]).toBe(50);
});

it("names a heading that is not drawn", () => {
  expect(() =>
    headingMeasurer(root())({ kind: "lane", id: "missing" }),
  ).toThrow("Heading not drawn: lane missing");
});
