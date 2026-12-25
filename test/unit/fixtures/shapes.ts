export const shapes = [
  "initial",
  "rounded",
  "box",
  "circle",
  "diamond",
  "bar",
  "final",
] as const;
export function shapesMap(direction: "down" | "right" = "down") {
  const kinds = Object.fromEntries(
    shapes.map((shape) => [shape, { shape, label: shape }]),
  );
  const nodes = Object.fromEntries(
    shapes.map((kind) => [
      kind,
      { kind, label: kind, tag: "Tag", layer: "state" },
    ]),
  );
  const edges = Object.fromEntries(
    shapes.slice(1).map((to, i) => ["e" + i, { from: shapes[i], to }]),
  );
  return {
    id: "shapes",
    title: "Shapes",
    format: 3,
    direction,
    layers: { state: { label: "State" } },
    kinds,
    nodes,
    edges,
    scenarios: [
      {
        id: "all",
        label: "All",
        steps: [
          {
            id: "all",
            title: "All",
            text: "Shapes",
            show: [...shapes],
            current: ["circle"],
            edges: Object.keys(edges),
          },
        ],
      },
    ],
  };
}
