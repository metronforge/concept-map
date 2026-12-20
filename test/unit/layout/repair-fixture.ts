import { SourceMapSchema, type SourceMap } from "../../../src/schema.js";
import type { LayoutPoint, LayoutResult } from "../../../src/layout/types.js";
import {
  buildProblem,
  problemGraph,
} from "../../../src/layout/build-problem.js";
import { fontTableMeasurer } from "../../../src/layout/measure.js";
import { routeDrawings } from "../../../src/layout/route-drawings.js";

const boxes: LayoutResult["nodes"] = {
  a: [0, 0, 60, 36],
  b: [300, 0, 60, 36],
  c: [0, 200, 60, 36],
  d: [300, 200, 60, 36],
  s: [100, 100, 60, 36],
};

export const placementHints: NonNullable<SourceMap["layout"]>["hints"] = [
  { kind: "sameRank", nodes: ["a", "b"], strength: "required" },
  {
    kind: "relation",
    node: "b",
    of: "a",
    side: "right",
    gap: 240,
    exact: true,
    strength: "required",
  },
  {
    kind: "align",
    nodes: ["a", "b"],
    same: "y",
    anchor: "start",
    strength: "required",
  },
  {
    kind: "between",
    node: "s",
    of: ["a", "d"],
    at: [1, 2],
    axes: ["y"],
    strength: "required",
  },
  {
    kind: "equalSpacing",
    nodes: ["a", "s", "d"],
    axis: "y",
    strength: "required",
  },
];

export function repairFixture(kind: "pin" | "side" = "pin") {
  const target: LayoutResult = {
    nodes: structuredClone(boxes),
    edges: {
      ac: {
        points: [
          [30, 36],
          [30, 200],
        ],
      },
      bd: {
        points: [
          [330, 36],
          [330, 200],
        ],
      },
    },
    lanes: {},
  };
  const source = SourceMapSchema.parse({
    format: 3,
    id: "repair",
    title: "Repair a drawing",
    layers: { work: { label: "Work" } },
    nodes: Object.fromEntries(
      Object.keys(boxes).map((id) => [id, { label: id, layer: "work" }]),
    ),
    edges: { ac: { from: "a", to: "c" }, bd: { from: "b", to: "d" } },
    scenarios: [
      {
        id: "all",
        label: "All",
        steps: [
          {
            id: "show",
            title: "Show",
            text: "",
            show: Object.keys(boxes),
            edges: ["ac", "bd"],
          },
        ],
      },
    ],
    layout: {
      hints: [
        ...Object.entries(boxes).map(([node, [x, y]]) => ({
          kind: "pin",
          node,
          at: [x + 30, y + 18],
          strength: node === "s" && kind === "pin" ? "required" : "preferred",
        })),
        ...(kind === "side"
          ? [
              {
                kind,
                edge: "ac",
                end: "from",
                side: "right",
                strength: "required",
              },
            ]
          : []),
      ],
    },
  });
  // The engine leaves s on bd, giving the detour stage a line to reroute.
  const engine = structuredClone(target);
  engine.nodes.s[0] = 300;
  const repair = structuredClone(target);
  const start: LayoutPoint[] =
    kind === "pin"
      ? [
          [30, 36],
          [30, 70],
          [80, 70],
        ]
      : [
          [60, 18],
          [80, 18],
        ];
  repair.edges.ac.points = [...start, [80, 160], [30, 160], [30, 200]];
  const unsafe = structuredClone(repair);
  // A new contact with ac, even though the contact with bd disappears.
  for (const point of unsafe.edges.ac.points)
    if (point[0] === 80) point[0] = 130;

  // Both arrows cross s and each other. All four preferred boxes change rank.
  const crossed = structuredClone(target);
  const { a, b, c, d } = crossed.nodes;
  Object.assign(crossed.nodes, { a: d, b: c, c: a, d: b });
  crossed.edges.ac.points = [
    [360, 218],
    [380, 218],
    [380, 110],
    [30, 110],
    [30, 36],
  ];
  crossed.edges.bd.points = [
    [30, 200],
    [30, 125],
    [220, 125],
    [220, 60],
    [330, 60],
    [330, 36],
  ];
  const invalid = structuredClone(target);
  if (kind === "pin") invalid.nodes.s[0] = 400;
  const problem = buildProblem(source, fontTableMeasurer.measure, false);
  const graph = problemGraph(problem);
  const routes = (original: LayoutResult) =>
    routeDrawings(source, graph, original, fontTableMeasurer, {
      measurer: fontTableMeasurer,
      widthEm: 39,
    });
  return {
    source,
    problem,
    graph,
    routes,
    target,
    engine,
    repair,
    unsafe,
    crossed,
    invalid,
  };
}
