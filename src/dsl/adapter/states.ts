import type { State, StepTrace, Trace } from "../interpreter.js";
import { isRef } from "../interpreter/values.js";
import { unique, type Builder, type MapStep } from "./builder.js";
import { formatValue } from "./format-value.js";
import { startMark } from "./start-mark.js";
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
  const id = builder.stateId(entity, values, parts);
  // One changing text describes the state by itself. Without a text there is
  // nothing to say yet, so the state is only the mark where the story starts.
  const [only] = values;
  if (
    values.length === 1 &&
    only === undefined &&
    builder.isText(entity, props[0]!)
  )
    return startMark(builder, id, builder.typeOf(entity));
  const label =
    values.length === 1 && typeof only === "string" && only
      ? only
      : parts.length === 0
        ? builder.labelOf(entity)
        : `${builder.labelOf(entity)}: ${parts.join(" · ")}`;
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
  // Nothing changed: a loop on the state of the first visible subject.
  const subject = stateSubjects(step).find((r) => current.has(r));
  const node = subject === undefined ? undefined : current.get(subject);
  if (node !== undefined) {
    out.current.push(node);
    const refused = step.refused !== undefined;
    if (!refused || step.by !== undefined)
      out.edges.push(builder.edge(node, node, edgeLabel(step), refused));
  } else {
    // The step acts on something outside the view: keep the current states lit.
    out.current.push(...current.values());
  }
  return node;
}

function stateSubjects(step: StepTrace): string[] {
  // Each entity argument is followed by the entities it links to.
  const candidates = step.args.filter(isRef).flatMap((a) => [
    a.ref,
    ...Object.values(step.state[a.ref] ?? {})
      .filter(isRef)
      .map((v) => v.ref),
  ]);
  if (step.refused !== undefined && step.by !== undefined)
    candidates.push(step.by);
  return candidates;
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
  const touched = trace.viewOf ?? touchedStates(trace);
  return new Map(
    Array.from(touched, (entity) => [
      entity,
      stateNode(builder, entity, props.get(entity) ?? [], trace.start),
    ]),
  );
}

function touchedStates(trace: Trace): Set<string> {
  const touched = new Set(
    trace.steps.flatMap((step) => step.changes.map((c) => c.entity)),
  );
  for (const step of trace.steps) {
    if (step.refused === undefined || step.by === undefined) continue;
    const subjects = stateSubjects(step);
    if (!subjects.some((ref) => touched.has(ref))) touched.add(subjects[0]!);
  }
  return touched;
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
