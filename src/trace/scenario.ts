import type { Hop, Options, RunStep, Values, Visit } from "./record.js";
import { visibleSteps } from "./shorten.js";
import { changes } from "./values.js";

function describe(
  { title, text, visits }: RunStep,
  id: string,
  seen: Set<string>,
) {
  const show: string[] = [];
  const edges = new Set<string>();
  for (const { node, edge } of visits) {
    if (!seen.has(node)) show.push(node);
    seen.add(node);
    if (edge) edges.add(edge);
  }
  const log = visits.flatMap((visit) => visit.log);
  return {
    id,
    title,
    text: text ?? log.join("; "),
    show,
    current: [visits.at(-1)!.node],
    edges: [...edges],
    log,
  };
}

function play(
  visit: Visit,
  step: string,
  state: Map<string, Values[string]>,
): Hop {
  const { node, edge, reverse, fail, log, values } = visit;
  const set = changes(state, values);
  return {
    node,
    step,
    log: [...log],
    ...(edge && { edge }),
    ...(reverse && { reverse }),
    ...(fail && { fail }),
    ...(set && { set }),
  };
}

export function scenario(run: RunStep[], options: Options) {
  const steps: ReturnType<typeof describe>[] = [];
  const flow: Hop[] = [];
  const repeatBadges: { edge: string; step: string }[] = [];
  const repeat = new Set(options.repeat);
  const seen = new Set<string>();
  const state = new Map<string, Values[string]>();
  for (const part of visibleSteps(run, options)) {
    if (flow.length + part.visits.length > 200)
      throw new Error(
        "Scenario exceeds 200 hops. Use a smaller input, skip() or shorten.",
      );
    const step = `step-${steps.length + 1}`;
    const described = describe(part, step, seen);
    steps.push(described);
    for (const visit of part.visits) flow.push(play(visit, step, state));
    for (const edge of described.edges)
      if (repeat.has(edge)) repeatBadges.push({ edge, step });
  }
  return {
    id: options.id,
    label: options.label,
    steps,
    flow,
    ...(state.size > 0 && { variables: [...state.keys()] }),
    ...(repeatBadges.length > 0 && { repeatBadges }),
  };
}
