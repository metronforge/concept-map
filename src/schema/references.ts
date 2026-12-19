import type { SourceMap, ResolvedMap } from "../schema.js";
import { checkTransitions } from "./transitions.js";
type MapData = SourceMap | ResolvedMap;
type Check = (
  path: string,
  kind: string,
  id: string | undefined,
  values: object | readonly string[],
) => void;

function unique(
  ids: string[],
  path: string,
  kind: string,
  errors: string[],
  field = ".id",
) {
  const seen = new Set<string>();
  ids.forEach((id, i) => {
    if (seen.has(id))
      errors.push(`${path}[${i}]${field}: duplicate ${kind} “${id}”`);
    seen.add(id);
  });
}
function steps(
  map: MapData,
  s: MapData["scenarios"][number],
  path: string,
  check: Check,
) {
  s.steps.forEach((step, i) => {
    const p = `${path}.steps[${i}]`;
    for (const field of ["show", "current"] as const)
      for (const id of step[field])
        check(`${p}.${field}`, "node", id, map.nodes);
    for (const id of step.edges) check(`${p}.edges`, "edge", id, map.edges);
    for (const id of step.defs)
      check(`${p}.defs`, "definition", id, map.definitions);
    check(`${p}.code`, "code", step.code, map.code);
  });
}
function scenarios(map: MapData, check: Check, errors: string[]) {
  map.scenarios.forEach((s, i) => {
    const p = `scenarios[${i}]`,
      ids = s.steps.map((t) => t.id);
    unique(ids, `${p}.steps`, "step", errors);
    steps(map, s, p, check);
    for (const id of Object.keys(s.nodeLabels ?? {}))
      check(`${p}.nodeLabels.${id}`, "node", id, map.nodes);
    s.flow?.forEach((h, j) => {
      check(`${p}.flow[${j}].node`, "node", h.node, map.nodes);
      check(`${p}.flow[${j}].edge`, "edge", h.edge, map.edges);
      check(`${p}.flow[${j}].step`, "step", h.step, ids);
    });
    s.repeatBadges?.forEach((b, j) => {
      check(`${p}.repeatBadges[${j}].edge`, "edge", b.edge, map.edges);
      check(`${p}.repeatBadges[${j}].step`, "step", b.step, ids);
    });
  });
}
function concepts(map: MapData, check: Check) {
  map.concepts.forEach((group, i) =>
    group.items.forEach((c, j) => {
      const p = `concepts[${i}].items[${j}]`;
      check(`${p}.definition`, "definition", c.definition, map.definitions);
      for (const id of c.nodes) check(`${p}.nodes`, "node", id, map.nodes);
      const scenario =
        c.step.scenario ?? map.conceptScenario ?? map.scenarios[0].id;
      check(
        `${p}.step.scenario`,
        "scenario",
        scenario,
        map.scenarios.map((s) => s.id),
      );
      const s = map.scenarios.find((s) => s.id === scenario);
      if (s)
        check(
          `${p}.step.step`,
          "step",
          c.step.step,
          s.steps.map((t) => t.id),
        );
    }),
  );
}
type Hint = NonNullable<MapData["layout"]>["hints"][number];
type StatedRelation = Extract<
  Hint,
  { kind: "relation" | "align" | "between" | "equalSpacing" }
>;
/** Nodes of one stated relation must be known and distinct; the same node in
 * different hints is redundant or contradictory, never a reference error. */
function relationReferences(
  hint: StatedRelation,
  path: string,
  nodes: object,
  check: Check,
  errors: string[],
) {
  const fields: [string, string][] =
    hint.kind === "align" || hint.kind === "equalSpacing"
      ? hint.nodes.map((id, j) => [`${path}.nodes[${j}]`, id])
      : hint.kind === "relation"
        ? [
            [`${path}.node`, hint.node],
            [`${path}.of`, hint.of],
          ]
        : [
            [`${path}.node`, hint.node],
            [`${path}.of[0]`, hint.of[0]],
            [`${path}.of[1]`, hint.of[1]],
          ];
  const seen = new Map<string, string>();
  for (const [field, id] of fields) {
    check(field, "node", id, nodes);
    const previous = seen.get(id);
    if (previous)
      errors.push(`${field}: node “${id}” repeats ${previous} in one hint`);
    else seen.set(id, field);
  }
}
function pinOnce(
  node: string,
  path: string,
  pins: Map<string, string>,
  errors: string[],
) {
  const previous = pins.get(node);
  if (previous)
    errors.push(`${path}.node: duplicate pin for ${node} (${previous})`);
  else pins.set(node, path);
}
function hints(map: MapData, check: Check, errors: string[]) {
  const required = new Map<string, { side: string; path: string }>();
  const pins = new Map<string, string>();
  map.layout?.hints.forEach((hint, i) => {
    const path = `layout.hints[${i}]`;
    if (hint.kind === "sameRank") {
      unique(hint.nodes, `${path}.nodes`, "node", errors, "");
      hint.nodes.forEach((id, j) =>
        check(`${path}.nodes[${j}]`, "node", id, map.nodes),
      );
    } else if (
      hint.kind === "relation" ||
      hint.kind === "align" ||
      hint.kind === "between" ||
      hint.kind === "equalSpacing"
    ) {
      relationReferences(hint, path, map.nodes, check, errors);
    } else if (hint.kind === "pin") {
      check(`${path}.node`, "node", hint.node, map.nodes);
      pinOnce(hint.node, path, pins, errors);
    } else {
      check(`${path}.edge`, "edge", hint.edge, map.edges);
      if (
        hint.kind !== "side" ||
        hint.strength !== "required" ||
        "viewBox" in map
      )
        return;
      const key = `${hint.edge}.${hint.end}`;
      const previous = required.get(key);
      if (previous && previous.side !== hint.side)
        errors.push(
          `Contradictory required sides: ${previous.path} and ${path} for ${key} (${previous.side}, ${hint.side})`,
        );
      else required.set(key, { side: hint.side, path });
    }
  });
}
/** Check references and scenario transitions before layout. */
export function validateReferences(map: SourceMap | ResolvedMap): void {
  const errors: string[] = [];
  const check: Check = (path, kind, id, values) => {
    if (
      id !== undefined &&
      !(Array.isArray(values) ? values.includes(id) : Object.hasOwn(values, id))
    )
      errors.push(`${path}: unknown ${kind} “${id}”`);
  };
  const scenarioIds = map.scenarios.map((s) => s.id);
  unique(scenarioIds, "scenarios", "scenario", errors);
  check("conceptScenario", "scenario", map.conceptScenario, scenarioIds);
  for (const [id, n] of Object.entries(map.nodes))
    check(`nodes.${id}.lane`, "lane", n.lane, map.lanes);
  for (const [id, edge] of Object.entries(map.edges)) {
    for (const end of ["from", "to"] as const)
      if (!Object.hasOwn(map.frames, edge[end]))
        check(`edges.${id}.${end}`, "node", edge[end], map.nodes);
  }
  for (const [id, frame] of Object.entries(map.frames))
    for (const node of frame.showWith)
      check(`frames.${id}.showWith`, "node", node, map.nodes);
  for (const [id, nodes] of Object.entries(map.callouts))
    for (const node of nodes) check(`callouts.${id}`, "node", node, map.nodes);
  scenarios(map, check, errors);
  concepts(map, check);
  hints(map, check, errors);
  checkTransitions(map, errors);
  if (errors.length) throw new Error(errors.join("\n"));
}
