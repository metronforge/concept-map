import { SourceMapSchema } from "../../../src/schema.js";

export function exactSource(minimum = false, fraction = false) {
  return SourceMapSchema.parse({
    format: 3,
    id: "between",
    title: "Between",
    layers: { main: { label: "Main" } },
    nodes: {
      a: { label: "A", layer: "main" },
      m: { label: "M", layer: "main" },
      z: { label: "Z", layer: "main" },
    },
    edges: {},
    layout: {
      hints: [
        { kind: "pin", node: "a", at: [30, 18], strength: "required" },
        {
          kind: "pin",
          node: "z",
          at: [390 + (fraction ? 1 / 64 : 0), 298],
          strength: "required",
        },
        { kind: "between", node: "m", of: ["a", "z"], strength: "required" },
        ...(minimum
          ? [
              {
                kind: "relation",
                node: "m",
                of: "a",
                side: "right",
                gap: 32,
                strength: "required",
              },
            ]
          : []),
      ],
    },
    scenarios: [
      {
        id: "s",
        label: "S",
        steps: [{ id: "one", title: "One", text: "", show: ["a", "m", "z"] }],
      },
    ],
  });
}
