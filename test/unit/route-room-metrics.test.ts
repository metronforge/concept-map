import { expect, test } from "vitest";
import { ResolvedMapSchema } from "../../src/schema.js";
import { routingRoom } from "../../src/layout/route/route-room-gaps.js";

function drawing(paths: Record<string, string>, kind?: "diamond" | "circle") {
  return ResolvedMapSchema.parse({
    format: 3,
    id: "room",
    title: "Room",
    viewBox: [140, 100],
    layers: { main: { label: "Main" } },
    ...(kind ? { kinds: { shape: { label: "Shape", shape: kind } } } : {}),
    nodes: {
      a: { label: "A", layer: "main", box: [10, 30, 20, 30] },
      b: { label: "B", layer: "main", box: [110, 30, 20, 30] },
      c: {
        label: "C",
        layer: "main",
        box: [45, 19, 20, 20],
        ...(kind ? { kind: "shape" } : {}),
      },
    },
    edges: Object.fromEntries(
      Object.entries(paths).map(([id, path]) => [
        id,
        { from: "a", to: "b", path },
      ]),
    ),
    scenarios: [
      {
        id: "all",
        label: "All",
        steps: [
          { id: "start", title: "Start", text: "", show: ["a", "b", "c"] },
        ],
      },
    ],
  });
}

test("reports clearance, port setback and gap of overlapping parallel runs", () => {
  const map = drawing({ a: "M30,45 L70,45 L110,45", b: "M30,57 L110,57" });
  const result = routingRoom(map);
  expect(result).toMatchObject({
    clearance: 6,
    ownClearance: Infinity,
    corner: 3,
    gap: 12,
    pairedGap: 12,
    detour: 1,
  });
  expect(result.problems).toEqual(["clearance", "corner"]);
});

test("measures the unoccupied space outside a diamond and a circle", () => {
  for (const [kind, distance] of [
    ["diamond", Math.SQRT2 * 7],
    ["circle", Math.hypot(14, 10) - 10],
  ] as const) {
    const map = drawing({ a: "M30,43 L45,43" }, kind);
    expect(routingRoom(map).clearance).toBeCloseTo(distance);
  }
});

test("ignores terminal segments for own clearance and uses Manhattan distance for detour", () => {
  const map = drawing({ a: "M30,45 L35,45 L35,75 L105,75 L105,45 L110,45" });
  const result = routingRoom(map);
  expect(result.ownClearance).toBe(5);
  expect(result.detour).toBe(1.75);
});

test("short terminal sides allow only the midpoint", () => {
  const map = drawing({ a: "M20,60 L20,70 L120,70 L120,60" });
  map.nodes.a.box = [15, 30, 10, 30];
  map.nodes.b.box = [115, 30, 10, 30];
  expect(routingRoom(map).problems).not.toContain("corner");
  map.edges.a.path = "M19,60 L19,70 L119,70 L119,60";
  expect(routingRoom(map).problems).toContain("corner");
});
