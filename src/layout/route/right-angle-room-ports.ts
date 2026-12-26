import type { Constraint } from "../problem.js";
import type { LayoutGraph, LayoutResult } from "../types.js";
import type { channelInput } from "./channel-input.js";
import { channelSides } from "./channel-sides.js";

type Sides = NonNullable<Parameters<typeof channelInput>[3]>;
export type PortPolicy = "engine" | "reading" | "balanced" | "returns";

type Ports = Sides[string];
type Side = Ports["from"];
const faces = [
  ["right", "left"],
  ["bottom", "top"],
] as const;

function directed(from: number, to: number, axis: number): Side {
  return faces[axis][to >= from ? 0 : 1];
}

function balancedPorts(
  boxes: LayoutResult["nodes"],
  from: string,
  to: string,
  reading: number,
  policy: Exclude<PortPolicy, "engine">,
): Ports {
  const across = 1 - reading;
  const centre = (id: string, axis: number) =>
    boxes[id][axis] + boxes[id][axis + 2] / 2;
  const first = centre(from, reading),
    second = centre(to, reading);
  const a = centre(from, across),
    b = centre(to, across);
  const port = {
    from: directed(first, second, reading),
    to: directed(second, first, reading),
  };
  if (from === to) return { ...port, to: faces[across][0] };
  const apart =
    Math.abs(a - b) >= (boxes[from][across + 2] + boxes[to][across + 2]) / 2;
  if (policy === "returns" && first > second)
    return { from: faces[across][0], to: faces[across][0] };
  if (policy === "reading" || !apart) return port;
  if (first <= second) port.from = directed(a, b, across);
  else port.to = directed(b, a, across);
  return port;
}

export function sidesFor(
  graph: Pick<LayoutGraph, "edges">,
  input: LayoutResult,
  constraints: Constraint[],
  policy: Exclude<PortPolicy, "engine">,
  readingAxis: number,
): Sides {
  return Object.fromEntries(
    graph.edges.map(({ id, from, to }) => {
      const selected = balancedPorts(
        input.nodes,
        from,
        to,
        readingAxis,
        policy,
      );
      if (constraints.length) {
        const constrained = channelSides(
          input.nodes[from],
          input.nodes[to],
          id,
          constraints,
        );
        for (const hint of constraints)
          if (hint.kind === "side" && hint.edge === id)
            selected[hint.end] = constrained[hint.end];
      }
      return [id, selected];
    }),
  );
}

export const roomPolicies = [
  ["engine", 0],
  ["engine", 1],
  ["reading", 1],
  ["balanced", 2],
  ["balanced", 1],
  ["balanced", 0],
  ["returns", 2],
  ["returns", 1],
  // Early routes can block later ports. Retry the crossing-free proposal
  // with the same ports and spacing and a different reservation order.
  ["balanced", 2, true],
] as const;
export type RoomPolicy = (typeof roomPolicies)[number];
