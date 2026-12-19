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

/**
 * Context is everything the player has revealed so far: every earlier
 * current node and every node shown by this or an earlier step.
 */
export function checkTransitions(map: MapData, errors: string[]) {
  const graph = neighbors(map);
  map.scenarios.forEach((scenario, i) => {
    const revealed = new Set<string>();
    let previous = new Set<string>();
    scenario.steps.forEach((step, j) => {
      const active = step.current.filter((node) => graph.has(node));
      const current = new Set(active);
      for (const node of step.show) revealed.add(node);
      const context = (node: string) => revealed.has(node);
      const allowed = (node: string) => current.has(node) || context(node);
      const path = `scenarios[${i}].steps[${j}]`;
      const where = `scenario “${scenario.id}”, step “${step.id}”`;
      step.edges.forEach((id, k) => {
        if (!Object.hasOwn(map.edges, id)) return;
        const { from, to } = map.edges[id];
        if (!graph.has(from) || !graph.has(to)) return;
        if (!allowed(from) || !allowed(to))
          errors.push(
            `${path}.edges[${k}]: ${where}, rule 2: edge “${id}” (${from} → ${to}) has an endpoint outside the context and current nodes`,
          );
      });
      const connected = (node: string) =>
        previous.has(node) || graph.get(node)?.some(context);
      if (j && current.size && !active.some(connected))
        errors.push(
          `${path}.current: ${where}, rule 3: jump from [${[...previous]}] to [${active}]`,
        );
      for (const node of current) revealed.add(node);
      previous = current;
    });
  });
}
