// Usage: node scripts/benchmark-relations.mjs [compiled repository root]
// Compare this run with the last pre-incremental revision, ae17067.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { performance } from "node:perf_hooks";

const root = resolve(process.argv[2] ?? ".");
const moduleAt = (name) =>
  import(pathToFileURL(resolve(root, `dist/layout/relations/${name}.js`)).href);
const [{ explainRelations }, { rankRelations }, { crossRelations }] =
  await Promise.all([moduleAt("explain"), moduleAt("rank"), moduleAt("cross")]);

function median(values) {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
}

function time(system) {
  explainRelations(system);
  const samples = Array.from({ length: 5 }, () => {
    const start = performance.now();
    explainRelations(system);
    return Math.round((performance.now() - start) * 1000) / 1000;
  });
  return { relations: system.relations.length, medianMs: median(samples) };
}

function randomSystem(count) {
  let seed = 93;
  const next = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32;
  const variables = Array.from({ length: 30 }, (_, i) => ({
    id: `v${i}`,
    size: 0,
  }));
  const relations = Array.from({ length: count }, (_, i) => {
    const from = Math.floor(next() * 29);
    const to = from + 1 + Math.floor(next() * (29 - from));
    return {
      id: `r${i}`,
      from: `v${from}`,
      to: `v${to}`,
      kind: "minimum",
      gap: Math.floor(next() * 4),
    };
  });
  return {
    variables,
    anchors: [{ id: "origin", variable: "v0", position: 0 }],
    relations,
  };
}

function bookSystems() {
  const books = JSON.parse(
    readFileSync("test/fixtures/book-maps.json", "utf8"),
  );
  return books.flatMap(({ id, map }) => {
    const boxes = Object.fromEntries(
      Object.entries(map.nodes).map(([key, node]) => [key, node.box]),
    );
    const nodes = Object.keys(map.nodes).map((key) => ({ id: key }));
    const edges = Object.entries(map.edges)
      .filter(([, edge]) => boxes[edge.from] && boxes[edge.to])
      .map(([key, edge]) => ({ id: key, from: edge.from, to: edge.to }));
    const first = nodes[0]?.id;
    const pins = first
      ? [
          {
            kind: "pin",
            node: first,
            position: [
              boxes[first][0] + boxes[first][2] / 2,
              boxes[first][1] + boxes[first][3] / 2,
            ],
            strength: "required",
          },
        ]
      : [];
    const byRank = new Map();
    for (const node of nodes) {
      const center = boxes[node.id][1] + boxes[node.id][3] / 2;
      byRank.set(center, [...(byRank.get(center) ?? []), node.id]);
    }
    const sameRank = [...byRank.values()]
      .filter((group) => group.length > 1)
      .map((group) => ({ kind: "sameRank", nodes: group }));
    const problem = { nodes, edges, constraints: [...pins, ...sameRank] };
    return [
      { id: `${id}-rank`, system: rankRelations(problem, boxes, 16) },
      { id: `${id}-cross`, system: crossRelations(problem, boxes, 16) },
    ];
  });
}

const book = Object.fromEntries(
  bookSystems().map(({ id, system }) => [id, time(system)]),
);
const random = Object.fromEntries(
  [50, 200, 500].map((count) => [count, time(randomSystem(count))]),
);
console.log(
  JSON.stringify(
    {
      revision:
        root === resolve(".")
          ? "current"
          : "ae17067 (last pre-incremental revision)",
      method: "five timed runs after one warm-up; median milliseconds",
      book,
      random,
    },
    null,
    2,
  ),
);
