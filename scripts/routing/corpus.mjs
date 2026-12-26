import { readFileSync } from "node:fs";
import { loadProgram, runAll, toSourceMap } from "../../dist/dsl/index.js";
import { stripGeometry } from "../comparison/maps.mjs";

const read = (path) => readFileSync(path, "utf8");

function tree(count) {
  const ids = Array.from({ length: count }, (_, i) => `n${i}`);
  const nodes = Object.fromEntries(
    ids.map((id, i) => [id, { label: `Node ${i}`, layer: "main" }]),
  );
  const edges = {};
  for (let i = 1; i < count; i++) {
    edges[`tree-${i}`] = { from: ids[Math.floor((i - 1) / 2)], to: ids[i] };
    if (i % 5 === 0)
      edges[`return-${i}`] = { from: ids[i], to: ids[Math.max(0, i - 7)] };
  }
  return {
    format: 3,
    id: `tree-${count}`,
    title: `Tree with ${count} nodes`,
    layers: { main: { label: "Tree" } },
    nodes,
    edges,
    scenarios: [
      {
        id: "all",
        label: "All",
        steps: [
          {
            id: "show",
            title: "Show",
            text: "",
            show: ids,
            edges: Object.keys(edges),
          },
        ],
      },
    ],
  };
}

export function routingCorpus() {
  const examples = [
    "agent/map",
    "coffee/map",
    "coffee/kinds",
    "door/map",
    "door/shapes",
    "gcd/map",
  ];
  const language = ["auto-waiting", "kitchen", "login-form", "thermometer"];
  return [
    ...examples.map((id) => [id, JSON.parse(read(`examples/${id}.json`))]),
    ...JSON.parse(read("test/fixtures/book-maps.json")).map(({ id, map }) => [
      `book/${id}`,
      stripGeometry(map),
    ]),
    ...language.map((id) => {
      const path = `examples/dsl/corpus/${id}.cmp`;
      const program = loadProgram(path, read);
      return [`dsl/${id}`, toSourceMap(program, runAll(program))];
    }),
    ...[15, 30, 60].map((count) => [`tree/${count}`, tree(count)]),
  ];
}
