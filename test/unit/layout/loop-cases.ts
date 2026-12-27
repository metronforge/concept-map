import * as fc from "fast-check";
import type { SourceMap } from "../../../src/schema.js";

export const loopCases = fc.record({
  count: fc.integer({ min: 1, max: 4 }),
  labelLength: fc.integer({ min: 4, max: 30 }),
  neighbour: fc.boolean(),
  frame: fc.boolean(),
  lane: fc.boolean(),
  direction: fc.constantFrom("down", "right"),
  shape: fc.constantFrom("box", "rounded", "circle", "diamond"),
});

export function loopMap(input: fc.ArbitraryValue<typeof loopCases>): SourceMap {
  const node = {
    label: "Call",
    layer: "calls",
    kind: "call",
    ...(input.lane && { lane: "inbox" }),
  };
  const edges = loopEdges(input);
  return {
    format: 3,
    id: "loops",
    title: "Loops",
    direction: input.direction,
    layers: { calls: { label: "Calls" } },
    kinds: { call: { label: "Call", shape: input.shape } },
    lanes: input.lane ? { inbox: { label: "Inbox", layer: "calls" } } : {},
    frames: input.frame
      ? { group: { label: "Group", showWith: ["call"] } }
      : {},
    nodes: input.neighbour
      ? { call: node, other: { ...node, label: "Agent" } }
      : { call: node },
    edges,
    scenarios: [
      {
        id: "calls",
        label: "Calls",
        steps: Object.keys(edges).map((edge) => ({
          id: edge,
          title: edge,
          text: edge,
          show: edge === "advance" ? ["other"] : ["call"],
          current: edge === "advance" ? ["call", "other"] : ["call"],
          edges: [edge],
        })),
      },
    ],
  };
}

function loopEdges(
  input: fc.ArbitraryValue<typeof loopCases>,
): SourceMap["edges"] {
  const ids = Array.from({ length: input.count }, (_, i) => `look${i + 1}`);
  const edges: SourceMap["edges"] = Object.fromEntries(
    ids.map((id, i) => [
      id,
      {
        from: "call",
        to: "call",
        label: "Review ".repeat(Math.ceil(input.labelLength / 7)) + (i + 1),
      },
    ]),
  );
  if (input.neighbour) edges.advance = { from: "call", to: "other" };
  return edges;
}
