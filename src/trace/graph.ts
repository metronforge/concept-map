export interface Graph {
  nodes: Record<string, { label: string }>;
  edges: Record<string, { from: string; to: string }>;
}

type Passage = { edge?: string; reverse?: boolean };

/** Format-3 IDs cannot contain the separator. A null route is ambiguous. */
function index(map: Graph) {
  const labels = new Map(
    Object.entries(map.nodes).map(([id, n]) => [id, n.label]),
  );
  const edges = new Map<string, { from: string; to: string }>();
  const routes = new Map<string, string | null>();
  for (const [id, { from, to }] of Object.entries(map.edges)) {
    edges.set(id, { from, to });
    const key = from + ">" + to;
    routes.set(key, routes.has(key) ? null : id);
  }

  return { labels, edges, routes };
}

export function graph(map: Graph) {
  const { labels, edges, routes } = index(map);
  function arrow(
    previous: string | undefined,
    node: string,
    { edge, reverse }: Passage,
    hop: number,
  ) {
    if (!labels.has(node)) throw new Error(`Hop ${hop}: unknown box "${node}"`);
    if (edge !== undefined) {
      const link = edges.get(edge);
      if (
        !link ||
        link.from !== (reverse ? node : previous) ||
        link.to !== (reverse ? previous : node)
      )
        throw new Error(
          `Hop ${hop}: arrow "${edge}" does not join ${previous} to ${node} in that direction`,
        );
      return edge;
    }
    if (reverse)
      throw new Error(`Hop ${hop}: name the arrow for reverse travel`);
    if (previous === undefined || previous === node) return;
    const route = routes.get(previous + ">" + node);
    if (route === undefined)
      throw new Error(`Hop ${hop}: no arrow from ${previous} to ${node}`);
    if (route === null)
      throw new Error(
        `Hop ${hop}: several arrows from ${previous} to ${node}, name one`,
      );
    return route;
  }
  return { labels, edges, arrow };
}
