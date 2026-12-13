import type { ResolvedMap, SourceMap } from "../schema.js";

type MapData = SourceMap | ResolvedMap;

function neighbors(map: MapData) {
  const graph = new Map<string, string[]>();
  for (const id of Object.keys(map.nodes)) graph.set(id, []);
  for (const id of Object.keys(map.frames)) graph.set(id, []);
  for (const { from, to } of Object.values(map.edges)) {
    const a = graph.get(from),
      b = graph.get(to);
    if (a && b) {
      a.push(to);
      b.push(from);
    }
  }
  return graph;
}

/** Only earlier current nodes persist. A step's show list expires with it. */
export function checkTransitions(map: MapData, errors: string[]) {
  const graph = neighbors(map);
  map.scenarios.forEach((scenario, i) => {
    const visited = new Set<string>();
    let previous = new Set<string>();
    scenario.steps.forEach((step, j) => {
      const active = step.current.filter((node) => graph.has(node));
      const current = new Set(active);
      const shown = new Set(step.show);
      const context = (node: string) => visited.has(node) || shown.has(node);
      // A missing current ID could supply one endpoint, never both distinct ends.
      const incomplete = active.length < step.current.length;
      const joins = (a: string, b: string) =>
        (current.has(a) || incomplete) &&
        (context(b) || current.has(b) || a === b);
      const path = `scenarios[${i}].steps[${j}]`;
      const where = `scenario “${scenario.id}”, step “${step.id}”`;
      step.edges.forEach((id, k) => {
        if (!Object.hasOwn(map.edges, id)) return;
        const { from, to } = map.edges[id];
        if (!graph.has(from) || !graph.has(to)) return;
        if (!joins(from, to) && !joins(to, from))
          errors.push(
            `${path}.edges[${k}]: ${where}, rule 2: edge “${id}” (${from} → ${to}) must join a current node to the context or another current node`,
          );
      });
      const connected = (node: string) =>
        previous.has(node) || graph.get(node)?.some(context);
      if (j && current.size && !active.some(connected))
        errors.push(
          `${path}.current: ${where}, rule 3: jump from [${[...previous]}] to [${active}]`,
        );
      for (const node of current) visited.add(node);
      previous = current;
    });
  });
}
