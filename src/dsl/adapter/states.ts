import type { State, StepTrace, Trace } from "../interpreter.js";
import { isRef } from "../interpreter/values.js";
import { formatValue, unique, type Builder, type MapStep } from "./builder.js";
import { baseStep, edgeLabel } from "./steps.js";

/**
 * The properties of each entity that change somewhere in the map's
 * scenarios. All scenarios share it, so one node id means one state.
 */
export function changingProperties(
  traces: readonly Trace[],
): Map<string, string[]> {
  const props = new Map<string, Set<string>>();
  for (const trace of traces) {
    for (const step of trace.steps) {
      for (const c of step.changes) {
        const set = props.get(c.entity) ?? new Set<string>();
        set.add(c.property);
        props.set(c.entity, set);
      }
    }
  }
  return new Map([...props].map(([e, s]) => [e, [...s]]));
}

function stateNode(
  builder: Builder,
  entity: string,
  props: string[],
  state: State,
): string {
  const values = props.map((p) => builder.stateValue(state, entity, p));
  const parts = props.map((p, i) => {
    const v = values[i];
    if (v === true) return p;
    if (v === false) return `not ${p}`;
    if (v === "") return `${p} empty`;
    if (v === null) return `no ${p}`;
    return `${p} ${formatValue(v, builder.labelOf)}`;
  });
  const label =
    parts.length === 0
      ? builder.labelOf(entity)
      : `${builder.labelOf(entity)}: ${parts.join(" · ")}`;
  const id = builder.stateId(entity, values, parts);
  return builder.node(id, label, builder.typeOf(entity));
}

function startStep(
  current: ReadonlyMap<string, string>,
  ids: Set<string>,
): MapStep {
  return {
    id: unique("start", ids),
    title: "Start",
    text: "The starting state.",
    show: [...current.values()],
    current: [...current.values()],
    edges: [],
    log: [],
  };
}

function unchangedStep(
  builder: Builder,
  step: StepTrace,
  current: ReadonlyMap<string, string>,
  out: MapStep,
): string | undefined {
  // Nothing changed: a loop on the state of the first entity the step names.
  // The step's entities in argument order, each followed by the entities it
  // links to (a locator leads to its element).
  const candidates = step.args.filter(isRef).flatMap((a) => [
    a.ref,
    ...Object.values(step.state[a.ref] ?? {})
      .filter(isRef)
      .map((v) => v.ref),
  ]);
  const subject = candidates.find((r) => current.has(r));
  const node = subject === undefined ? undefined : current.get(subject);
  if (node !== undefined) {
    out.current.push(node);
    out.edges.push(builder.edge(node, node, edgeLabel(step)));
  } else {
    // The step acts on something outside the view: keep the current states lit.
    out.current.push(...current.values());
  }
  return node;
}

export function statesSteps(
  builder: Builder,
  trace: Trace,
  props: Map<string, string[]>,
): MapStep[] {
  const current = startingNodes(builder, trace, props);
  const shown = new Set(current.values());
  const ids = new Set<string>();
  const start = startStep(current, ids);

  return [
    start,
    ...trace.steps.map((step, i) => {
      const out = baseStep(
        builder,
        step,
        ids,
        i === trace.steps.length - 1,
        trace.end,
      );
      const anchor = changedStates(builder, props, current, shown, step, out);
      builder.conflict(step, anchor, out, trace.scenario);
      return out;
    }),
  ];
}

function startingNodes(
  builder: Builder,
  trace: Trace,
  props: Map<string, string[]>,
) {
  // Listed entities are drawn even when this scenario leaves them unchanged.
  const touched = new Set(
    trace.viewOf ?? trace.steps.flatMap((s) => s.changes.map((c) => c.entity)),
  );
  return new Map(
    Array.from(touched, (entity) => [
      entity,
      stateNode(builder, entity, props.get(entity) ?? [], trace.start),
    ]),
  );
}

function changedStates(
  builder: Builder,
  props: Map<string, string[]>,
  current: Map<string, string>,
  shown: Set<string>,
  step: StepTrace,
  out: MapStep,
): string | undefined {
  const changed = new Set(
    step.changes.map((c) => c.entity).filter((e) => current.has(e)),
  );
  let anchor: string | undefined;
  for (const entity of changed) {
    const before = current.get(entity)!;
    anchor ??= before;
    const after = stateNode(
      builder,
      entity,
      props.get(entity) ?? [],
      step.state,
    );
    current.set(entity, after);
    if (!shown.has(after)) {
      shown.add(after);
      out.show.push(after);
    }
    out.current.push(after);
    out.edges.push(builder.edge(before, after, edgeLabel(step)));
  }
  return changed.size ? anchor : unchangedStep(builder, step, current, out);
}
