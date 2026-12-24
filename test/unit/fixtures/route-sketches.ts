import { bookMaps } from "../../../scripts/comparison/maps.mjs";
import { ResolvedMapSchema } from "../../../src/schema.js";

// Small hand sketches. A route starts and ends on a box side. The first
// step puts a visit number on the source before the arrows appear.
function sketch(
  points: Record<string, [number, number]>,
  arrows: [string, string, string?][],
) {
  const nodes = Object.fromEntries(
    Object.entries(points).map(([id, [x, y]]) => [
      id,
      { label: id, layer: "work", box: [x - 35, y - 20, 70, 40] },
    ]),
  );
  const edges = Object.fromEntries(
    arrows.map(([from, to, text]) => {
      const [x, y] = points[from],
        [u, v] = points[to];
      const path =
        y === v
          ? `M${x + 35} ${y} H${u - 35}`
          : `M${x} ${y + 20} V${(y + v) / 2} H${u} V${v - 20}`;
      return [
        from + "_" + to,
        {
          from,
          to,
          path,
          label: text
            ? { text, at: [(x + u) / 2, (y + v) / 2 - 12] }
            : undefined,
        },
      ];
    }),
  );
  return ResolvedMapSchema.parse({
    format: 3,
    id: "route",
    title: "Route",
    viewBox: [620, 500],
    layers: { work: { label: "Work" } },
    nodes,
    edges,
    scenarios: [
      {
        id: "s",
        label: "Path",
        display: { nodeBadges: true },
        steps: [
          {
            id: "visit",
            title: "Visit",
            text: "Start",
            show: Object.keys(nodes),
            current: [arrows[0][0]],
            edges: [],
          },
          { id: "go", title: "Go", text: "Follow", edges: Object.keys(edges) },
        ],
      },
    ],
  });
}
export const peers = () =>
  sketch({ a: [100, 120], b: [300, 120], c: [500, 120] }, [
    ["a", "b"],
    ["b", "c"],
  ]);
export const fork = () =>
  sketch({ a: [250, 80], b: [100, 240], c: [400, 240] }, [
    ["a", "b", "left"],
    ["a", "c", "right"],
  ]);
export const rows = () =>
  sketch(
    { a: [100, 80], b: [270, 80], c: [440, 80], d: [100, 260], e: [270, 260] },
    [
      ["a", "d"],
      ["b", "e"],
    ],
  );
export const blocked = () =>
  sketch({ dispatch: [100, 80], wall: [100, 220], fresh: [100, 360] }, [
    ["dispatch", "fresh"],
  ]);
export const diagonal = () =>
  sketch(
    {
      read: [90, 70],
      error: [310, 70],
      fixture: [150, 230],
      hookEnd: [390, 230],
    },
    [["read", "hookEnd", "run"]],
  );
export const offset = () =>
  sketch({ a: [100, 100], b: [280, 280] }, [["a", "b", "link"]]);

const small = { peers, fork, rows, blocked, diagonal, offset };

export function routeDrawing(id: string) {
  if (Object.hasOwn(small, id)) return small[id as keyof typeof small]();
  return bookMaps().find((m) => m.id === id)!.manual;
}
