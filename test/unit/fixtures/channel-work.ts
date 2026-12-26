import { SourceMapSchema } from "../../../src/schema.js";

export function channelWork(n: number, strength = "required", labels = false) {
  const nodes = Object.fromEntries(
    Array.from({ length: n }, (_, i) => [
      `n${i}`,
      { label: `Node ${i}`, layer: "body" },
    ]),
  );
  const edges: Record<string, { from: string; to: string; label?: string }> =
    {};
  let count = 0;
  function add(from: number, to: number) {
    const id = count++;
    edges[`e${id}`] = {
      from: `n${from}`,
      to: `n${to}`,
      ...(labels && { label: `Edge ${id}` }),
    };
  }
  for (let i = 1; i < n; i++) add(Math.floor((i - 1) / 2), i);
  for (let i = 5; i < n; i += 5) add(i, Math.max(0, i - 7));
  return SourceMapSchema.parse({
    format: 3,
    id: "channel-work",
    title: "Channel work",
    layers: { body: { label: "Body" } },
    nodes,
    edges,
    layout: {
      hints: Object.keys(nodes).map((node, i) => ({
        kind: "pin",
        node,
        strength,
        at: [(i % 8) * 180 + 100, Math.floor(i / 8) * 140 + 80],
      })),
    },
    scenarios: [
      {
        id: "show",
        label: "Show",
        steps: [
          {
            id: "all",
            title: "All",
            text: "",
            show: Object.keys(nodes),
            edges: Object.keys(edges),
          },
        ],
      },
    ],
  });
}
