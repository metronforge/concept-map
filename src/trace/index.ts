import { graph, type Graph } from "./graph.js";
import type { Options, RunStep, Values, Visit } from "./record.js";
import { scenario } from "./scenario.js";
import { snapshot } from "./values.js";

type Travel = { edge?: string; reverse?: boolean; fail?: boolean };

function requireVisits(steps: RunStep[]) {
  if (steps.at(-1)?.visits.length === 0)
    throw new Error(`Step ${steps.length} has no hops`);
}

function visitor(arrow: ReturnType<typeof graph>["arrow"]) {
  let previous: string | undefined;
  let count = 0;
  return function visit(
    node: string,
    values: Values = {},
    log: string | readonly string[] = [],
    travel: Travel = {},
  ): Visit {
    if (count >= 100_000)
      throw new Error("Hop 100001: raw record exceeds 100,000 hops");
    const edge = arrow(previous, node, travel, count + 1);
    const result = {
      node,
      edge,
      reverse: travel.reverse,
      fail: travel.fail,
      log: typeof log === "string" ? [log] : [...log],
      values: snapshot(values, count + 1),
    };
    previous = node;
    count++;
    return result;
  };
}

/** Record visits to the boxes of an authored map. Each scenario reads the run afresh. */
export function recorder(map: Graph) {
  const { labels, edges, arrow } = graph(map);
  const steps: RunStep[] = [];
  let explicit = false;
  const visit = visitor(arrow);

  function step(title: string, text?: string) {
    requireVisits(steps);
    explicit = true;
    steps.push({ title, text, visits: [] });
  }

  function hop(...args: Parameters<typeof visit>) {
    const next = visit(...args);
    if (!explicit) steps.push({ title: labels.get(next.node)!, visits: [] });
    steps.at(-1)!.visits.push(next);
  }

  function skip() {
    if (!steps.length) throw new Error("Cannot skip before the first step");
    steps.at(-1)!.skip = true;
  }

  function read(options: Options) {
    if (!steps.length) throw new Error("Cannot build a scenario without steps");
    requireVisits(steps);
    for (const id of options.repeat ?? [])
      if (!edges.has(id)) throw new Error(`Unknown repeat arrow "${id}"`);
    return scenario(steps, options);
  }

  return { step, hop, skip, scenario: read };
}
