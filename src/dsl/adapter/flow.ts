import type { SourceMap } from "../../schema.js";
import type { Trace } from "../interpreter.js";
import type { Program } from "../program.js";
import type { Builder, MapStep } from "./builder.js";
import { variableValue, type Variable } from "./variables.js";

type Hop = NonNullable<SourceMap["scenarios"][number]["flow"]>[number];

function stepHops(builder: Builder, step: MapStep, anchor: string): Hop[] {
  return step.edges.length
    ? step.edges.map((edge) => {
        const { to: node, dashed } = builder.edges[edge]!;
        return {
          node,
          edge,
          step: step.id,
          log: [],
          ...(dashed && builder.nodes[node]?.fail && { fail: true }),
        };
      })
    : [{ node: step.current[0] ?? anchor, step: step.id, log: [] }];
}

function values(
  program: Program,
  builder: Builder,
  state: Trace["start"],
  tracked: readonly Variable[],
) {
  return Object.fromEntries(
    tracked.map((v) => [v.name, variableValue(program, builder, state, v)]),
  );
}

export function scenarioFlow(
  program: Program,
  builder: Builder,
  trace: Trace,
  steps: MapStep[],
  tracked: readonly Variable[],
): Hop[] {
  const flow: Hop[] = [];
  const offset = steps.length - trace.steps.length;
  const fallback = steps.flatMap((step) => step.current)[0];
  if (!fallback) return flow;
  steps.forEach((step, i) => {
    const executed = trace.steps[i - offset];
    const changed = changedVariables(tracked, executed);
    const firstEdge = step.edges.length
      ? builder.edges[step.edges[0]!]
      : undefined;
    const anchor =
      firstEdge?.from ?? step.current[0] ?? flow.at(-1)?.node ?? fallback;
    const hops = stepHops(builder, step, anchor);
    if (i === 0) {
      const start = initialHop(
        anchor,
        step.id,
        values(program, builder, trace.start, tracked),
      );
      // A position before the first arrow, or a start snapshot before a change.
      if (firstEdge || changed.length) flow.push(start);
      else Object.assign(hops[0]!, start);
    }
    const last = hops.at(-1)!;
    last.log = step.log;
    if (executed && changed.length)
      last.set = values(program, builder, executed.state, changed);
    flow.push(...hops);
  });
  return flow;
}

function changedVariables(
  tracked: readonly Variable[],
  action: Trace["steps"][number] | undefined,
): Variable[] {
  return action
    ? tracked.filter((v) =>
        action.changes.some(
          (change) =>
            v.instance === change.entity && v.property === change.property,
        ),
      )
    : [];
}

function initialHop(node: string, step: string, set: Hop["set"]): Hop {
  return {
    node,
    step,
    log: [],
    ...(set && Object.keys(set).length && { set }),
  };
}
