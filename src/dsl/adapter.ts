// Turns the traces of one .cmp file into a concept-map source map (format 3).
// The map holds no geometry; @metronforge/concept-map lays it out.
//
// Two views, chosen per scenario with `view`:
// - interaction: a node per instance; an arrow from the performer of a step
//   to each entity it acts on.
// - states: a node per distinct state of every entity that changes; an arrow
//   from the state before a step to the state after it, or a loop when the
//   step changes nothing.

import type { SourceMap } from "@metronforge/concept-map";
import { SourceMapSchema } from "../schema.js";
import { Builder, slug, unique } from "./adapter/builder.js";
import { assignLanes, interactionSteps } from "./adapter/interaction.js";
import { changingProperties, statesSteps } from "./adapter/states.js";
import { startKind } from "./adapter/start-mark.js";
import { scenarioFlow } from "./adapter/flow.js";
import { variables } from "./adapter/variables.js";
import { appearance, arrowStyles, operationLabel } from "./presentation.js";
import { repeatBadges } from "./adapter/steps.js";
import { DslModelError } from "./errors.js";
import type { Trace } from "./interpreter.js";
import type { Program } from "./program.js";

export { slug } from "./adapter/builder.js";
export { formatValue } from "./adapter/format-value.js";

type View = "interaction" | "states";

function sharedView(traces: readonly Trace[]): View {
  if (traces.length === 0)
    throw new DslModelError(
      "the file has no scenarios to draw",
      undefined,
      undefined,
      { code: "invalid-map" },
    );
  const views = new Set(traces.map((t) => t.view ?? "interaction"));
  if (views.size > 1) {
    throw new DslModelError(
      `all scenarios of one map must use the same view, found: ${[...views].join(", ")}`,
      undefined,
      undefined,
      { code: "invalid-map" },
    );
  }
  const view = [...views][0];
  if (view !== "interaction" && view !== "states") {
    throw new DslModelError(`unknown view "${view}"`, undefined, undefined, {
      code: "invalid-view",
      fix: "use interaction or states",
    });
  }
  return view;
}

function buildScenarios(
  program: Program,
  builder: Builder,
  view: View,
  traces: readonly Trace[],
) {
  const scenarioIds = new Set<string>();
  const props = changingProperties(traces);
  return traces.map((trace) => {
    const steps =
      view === "states"
        ? statesSteps(builder, trace, props)
        : interactionSteps(builder, trace);
    const badges = repeatBadges(steps);
    const { selected } = variables(trace);
    const flow = scenarioFlow(program, builder, trace, steps, selected);
    return {
      id: unique(slug(trace.scenario), scenarioIds),
      label: trace.scenario,
      steps,
      ...(selected.length && { variables: selected.map((v) => v.name) }),
      ...(flow.length && { flow }),
      ...(badges.length > 0 ? { repeatBadges: badges } : {}),
    };
  });
}

export function placeHints(program: Program, nodes: object) {
  const sides = {
    "right-of": "right",
    "left-of": "left",
    above: "above",
    below: "below",
  } as const;
  return program.places.flatMap((place) => {
    const node = slug(place.subject);
    const of = slug(place.reference);
    return Object.hasOwn(nodes, node) && Object.hasOwn(nodes, of)
      ? [
          {
            place,
            hint: {
              kind: "relation" as const,
              node,
              side: sides[place.relation],
              of,
            },
          },
        ]
      : [];
  });
}

function nodeStyles(program: Program, builder: Builder) {
  const { kinds: looks, ...styling } = appearance(program);
  const kinds: SourceMap["kinds"] = { ...looks };
  for (const node of Object.values(builder.nodes))
    if (node.kind === startKind.id) kinds[startKind.id] = startKind.row;
    else if (!node.fail && Object.hasOwn(kinds, node.layer))
      node.kind = node.layer;
  return { ...(Object.keys(kinds).length && { kinds }), ...styling };
}

/** Builds one source map from all scenarios of a program.
 * @beta
 * @experimental
 */
export function toSourceMap(
  program: Program,
  traces: readonly Trace[],
  title?: string,
): SourceMap {
  const view = sharedView(traces);
  const builder = new Builder(program);
  const scenarios = buildScenarios(program, builder, view, traces);
  const lanes = view === "interaction" ? assignLanes(builder, traces) : {};
  const firstScenario = traces[0]!.scenario;
  const usableHints =
    view === "interaction"
      ? placeHints(program, builder.nodes).map(({ hint }) => hint)
      : [];

  const styling = nodeStyles(program, builder);

  const map = {
    format: 3,
    id: slug(title ?? firstScenario),
    title: title ?? firstScenario,
    layers: builder.layers,
    ...styling,
    ...styleArrows(program, builder.edges),
    ...(Object.keys(lanes).length > 0 ? { lanes } : {}),
    nodes: builder.nodes,
    edges: builder.edges,
    scenarios,
    ...(usableHints.length > 0 ? { layout: { hints: usableHints } } : {}),
  };
  return checkedMap(map);
}

function checkedMap(map: unknown): SourceMap {
  const parsed = SourceMapSchema.safeParse(map);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new DslModelError(
      `the generated map is not a valid concept-map source: ${issue?.path.join(".")}: ${issue?.message}`,
      undefined,
      undefined,
      { code: "invalid-map" },
    );
  }
  return parsed.data;
}

function styleArrows(program: Program, edges: Builder["edges"]) {
  if (!program.arrows?.length) return;
  const styles = arrowStyles(program);
  const ids = new Map<string, string>();
  const taken = new Set<string>();
  const edgeKinds: NonNullable<SourceMap["edgeKinds"]> = {};
  for (const edge of Object.values(edges)) {
    if (!edge.label) continue;
    if (edge.dashed) {
      const op = / refused$/.test(edge.label) && edge.label.slice(0, -8);
      if (op) edge.label = `${operationLabel(program, op)} refused`;
      continue;
    }
    const target = styles.has(edge.label)
      ? edge.label
      : edge.label.split(" / ")[0]!;
    const row = styles.get(target);
    if (!row) continue;
    // A label without a style needs no legend. It goes on the arrow.
    if (row.line === undefined && row.color === undefined) {
      edge.label = row.label + edge.label.slice(target.length);
      continue;
    }
    const id = ids.get(target) ?? unique(slug(target), taken);
    ids.set(target, id);
    edge.kind = id;
    edgeKinds[id] = row;
  }
  if (ids.size) return { edgeKinds };
}
