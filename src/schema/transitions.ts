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

/** Rule 2: both ends of each named edge are current or in context. */
function edgeErrors(
  map: MapData,
  graph: Map<string, string[]>,
  allowed: (node: string) => boolean,
  { edges, path, where }: { edges: string[]; path: string; where: string },
): string[] {
  return edges.flatMap((id, k) => {
    if (!Object.hasOwn(map.edges, id)) return [];
    const { from, to } = map.edges[id];
    if (!graph.has(from) || !graph.has(to)) return [];
    if (allowed(from) && allowed(to)) return [];
    return [
      `${path}.edges[${k}]: ${where}, rule 2: edge “${id}” (${from} → ${to}) has an endpoint outside the context and current nodes`,
    ];
  });
}

/**
 * Context is everything the player has revealed so far: every earlier
 * current node, every node shown by this or an earlier step, and every frame
 * revealed with one of those nodes.
 */
export function checkTransitions(map: MapData, errors: string[]) {
  const graph = neighbors(map);
  const frames = Object.entries(map.frames);
  /** Adds the frames that the player reveals with these nodes. */
  const reveal = (nodes: Set<string>) => {
    for (const [id, frame] of frames)
      if (frame.showWith.some((node) => nodes.has(node))) nodes.add(id);
  };
  map.scenarios.forEach((scenario, i) => {
    const revealed = new Set<string>();
    let previous = new Set<string>();
    scenario.steps.forEach((step, j) => {
      const active = step.current.filter((node) => graph.has(node));
      for (const node of step.show) revealed.add(node);
      reveal(revealed);
      const current = new Set(active);
      reveal(current);
      const context = (node: string) => revealed.has(node);
      const allowed = (node: string) => current.has(node) || context(node);
      const path = `scenarios[${i}].steps[${j}]`;
      const where = `scenario “${scenario.id}”, step “${step.id}”`;
      const at = { edges: step.edges, path, where };
      errors.push(...edgeErrors(map, graph, allowed, at));
      const connected = (node: string) =>
        previous.has(node) || graph.get(node)?.some(context);
      // A node with no arrows cannot connect to anything, so it is no jump.
      const linked = active.filter((node) => graph.get(node)?.length);
      if (j && linked.length && !linked.some(connected))
        errors.push(
          `${path}.current: ${where}, rule 3: jump from [${[...previous]}] to [${linked}]`,
        );
      for (const node of active) revealed.add(node);
      previous = new Set(active);
    });
  });
}
