import { bookMaps, exampleMaps, stripGeometry } from "../comparison/maps.mjs";
import { buildProblem } from "../../dist/layout/build-problem.js";
import { measureLabel } from "../../dist/layout/measure.js";
import { layout } from "../../dist/layout/index.js";
import { dagreEngine } from "../../dist/layout/dagre.js";
import { elkEngine } from "../../dist/layout/elk.js";

function benchmarkHints(problem, resolved) {
  const groups = new Map();
  for (const { id } of problem.nodes) {
    const box = resolved.nodes[id].box;
    const center = box[1] + box[3] / 2;
    groups.set(center, [...(groups.get(center) ?? []), id]);
  }
  const first = problem.nodes[0].id;
  const box = resolved.nodes[first].box;
  return [
    {
      kind: "pin",
      node: first,
      position: [box[0] + box[2] / 2, box[1] + box[3] / 2],
      strength: "required",
      path: "research.pin-first",
    },
    ...[...groups.values()]
      .filter((nodes) => nodes.length > 1)
      .map((nodes, i) => ({
        kind: "sameRank",
        nodes,
        strength: "required",
        path: `research.same-rank[${i}]`,
      })),
  ];
}

export async function* corpus() {
  for (const { id, manual, note } of bookMaps()) {
    const source = stripGeometry(manual);
    const problem = buildProblem(source, measureLabel);
    yield { id: `book/authored/${id}`, problem, resolved: manual, note };
    yield {
      id: `book/benchmark/${id}`,
      problem: {
        ...problem,
        constraints: [
          ...problem.constraints,
          ...benchmarkHints(problem, manual),
        ],
      },
      resolved: manual,
      note,
    };
  }
  for (const { id, source } of exampleMaps())
    for (const engine of [dagreEngine, elkEngine])
      yield {
        id: `examples/${engine.name}/${id}`,
        problem: buildProblem(source, measureLabel),
        resolved: await layout(source, engine),
      };
}

export function geometry(resolved) {
  return {
    nodes: Object.fromEntries(
      Object.entries(resolved.nodes).map(([id, node]) => [id, node.box]),
    ),
    lanes: Object.fromEntries(
      Object.entries(resolved.lanes).map(([id, lane]) => [
        id,
        [lane.x, lane.y, lane.w, lane.h],
      ]),
    ),
  };
}
