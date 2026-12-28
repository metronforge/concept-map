import type { StepTrace, Trace } from "../interpreter.js";
import { isRef } from "../interpreter/values.js";
import { slug, type Builder, type MapStep } from "./builder.js";
import { baseStep, edgeLabel } from "./steps.js";

export function interactionSteps(builder: Builder, trace: Trace): MapStep[] {
  const shown = new Set<string>();
  const ids = new Set<string>();
  return trace.steps.map((step, i) => {
    const out = baseStep(
      builder,
      step,
      ids,
      i === trace.steps.length - 1,
      trace.end,
    );
    const targets = step.args.filter(isRef).map((a) => a.ref);
    showParticipants(builder, step, targets, shown, out);
    interactionEdges(builder, step, targets, out);
    if (step.refused === undefined || step.by !== undefined)
      builder.conflict(
        step,
        step.by !== undefined ? slug(step.by) : out.current[0],
        out,
        trace.scenario,
      );
    return out;
  });
}

function interactionEdges(
  builder: Builder,
  step: StepTrace,
  targets: readonly string[],
  out: MapStep,
): void {
  if (step.by === undefined) return;
  const others = targets.filter((target) => target !== step.by);
  const refused = step.refused !== undefined;
  const endpoints = refused && !others.length ? [step.by] : others;
  for (const target of endpoints)
    out.edges.push(
      builder.edge(slug(step.by), slug(target), edgeLabel(step), refused),
    );
}

/**
 * Lanes for the interaction view. A lane's actor belongs to it, and so does
 * every instance that only steps of that lane act on. An instance that steps
 * of several lanes touch stays outside the lanes.
 */
export function assignLanes(
  builder: Builder,
  traces: readonly Trace[],
): Record<string, { label: string; layer: string }> {
  const lanes: Record<string, { label: string; layer: string }> = {};
  const seen = new Map<string, Set<string>>();
  for (const trace of traces) {
    for (const step of trace.steps) {
      if (step.lane === undefined) continue;
      const lane = slug(step.lane);
      lanes[lane] ??= {
        label: builder.labelOf(step.lane),
        layer: builder.typeOf(step.lane),
      };
      const involved = [
        step.lane,
        ...step.args.filter(isRef).map((a) => a.ref),
        ...step.changes.map((c) => c.entity),
      ];
      for (const ref of involved) {
        const set = seen.get(slug(ref)) ?? new Set<string>();
        set.add(lane);
        seen.set(slug(ref), set);
      }
    }
  }
  for (const lane of Object.keys(lanes)) {
    const layer = lanes[lane]!.layer;
    builder.layers[layer] ??= { label: layer };
  }
  for (const [id, node] of Object.entries(builder.nodes)) {
    const set = seen.get(id);
    if (lanes[id]) node.lane = id;
    else if (set && set.size === 1) node.lane = [...set][0]!;
  }
  return lanes;
}

function showParticipants(
  builder: Builder,
  step: StepTrace,
  targets: string[],
  shown: Set<string>,
  out: MapStep,
): void {
  const involved = new Set<string>();
  for (const c of step.changes) involved.add(c.entity);
  for (const t of targets) involved.add(t);
  if (step.by !== undefined) involved.add(step.by);
  for (const ref of involved) {
    const id = builder.node(
      slug(ref),
      builder.labelOf(ref),
      builder.typeOf(ref),
    );
    out.current.push(id);
    if (!shown.has(id)) {
      shown.add(id);
      out.show.push(id);
    }
  }
}
