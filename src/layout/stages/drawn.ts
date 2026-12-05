import type { ResolvedMap, SourceMap } from "../../schema.js";
import type { LabelMeasurer } from "../types.js";
import { measured } from "../measured.js";
import { polylines } from "./paths.js";
import { requireFiniteDrawing } from "./finite-domain.js";
import type { Rect, Vec } from "./plane.js";

/** Arrow-label size used by layout and rendering. */
export const TEXT = 10.5;
/** Rendered step-number radius at that size. */
const STEP_RADIUS = 8;

/** What a resolved map draws, as plain shapes. */
export interface Drawn {
  nodes: { id: string; box: Rect }[];
  edges: { id: string; from: string; to: string; lines: Vec[][] }[];
  labels: { id: string; box: Rect; uncertainty: number }[];
  steps: { id: string; at: Vec; scenarios: number[] }[];
  nodeSteps: { id: string; at: Vec; scenario: number; node: string }[];
  callouts: { id: string; at: Vec }[];
  radius: number;
}

/** Shapes of a resolved map, with text measured at `size`. */
export function drawn(
  source: SourceMap | ResolvedMap,
  resolved: ResolvedMap,
  size: number,
  measure: LabelMeasurer,
): Drawn {
  sameStructure(source, resolved);
  const edges = Object.entries(resolved.edges);
  return requireFiniteDrawing(
    {
      nodes: Object.entries(resolved.nodes).map(([id, n]) => ({
        id,
        box: n.box,
      })),
      edges: edges.map(([id, e]) => ({
        id,
        from: source.edges[id].from,
        to: source.edges[id].to,
        lines: edgeLines(id, e.path),
      })),
      labels: labels(resolved, size, measure),
      steps: steps(resolved),
      nodeSteps: nodeSteps(resolved, size),
      callouts: callouts(resolved, size),
      radius: (STEP_RADIUS / TEXT) * size,
    },
    resolved.viewBox,
  );
}

/** Callouts are always drawn, at the first target's top-left corner. */
function callouts(map: ResolvedMap, size: number): Drawn["callouts"] {
  const inset = (4 * size) / TEXT;
  return Object.entries(map.callouts).flatMap(([number, ids]) => {
    const node = map.nodes[ids[0]];
    if (!node) return [];
    const [x, y] = node.box;
    return [{ id: `callout:${number}`, at: [x + inset, y + inset] as Vec }];
  });
}

function edgeLines(id: string, path: string) {
  try {
    return polylines(path);
  } catch (error) {
    throw new RangeError(`check: edge “${id}”: ${(error as Error).message}`);
  }
}

function labels(
  resolved: ResolvedMap,
  size: number,
  measure: LabelMeasurer,
): Drawn["labels"] {
  return Object.entries(resolved.edges).flatMap(([id, e]) => {
    if (!e.label?.text) return [];
    const m = measured(measure, e.label.text, {
      fontSize: size,
      mono: true,
      edge: id,
    });
    // Text is drawn from its left baseline; the baseline sits a third of the
    // line height below the centre.
    const [x, y] = e.label.at;
    return [
      {
        id,
        uncertainty: m.uncertainty ?? 0,
        box: [
          x + (m.left ?? 0),
          y - (m.ascent ?? (m.height * 5) / 6),
          m.width,
          m.height,
        ] as Rect,
      },
    ];
  });
}

/** Arrow numbers and the numbers of repeated passes. */
function steps(resolved: ResolvedMap): Drawn["steps"] {
  return [
    ...Object.entries(resolved.edges).flatMap(([id, e]) =>
      e.badge
        ? [
            {
              id: `step:${id}`,
              at: e.badge,
              scenarios: resolved.scenarios.flatMap((s, i) =>
                s.steps.some((step) =>
                  step.edges.includes(id as keyof typeof resolved.edges),
                )
                  ? [i]
                  : [],
              ),
            },
          ]
        : [],
    ),
    ...resolved.scenarios.flatMap((s, i) =>
      (s.repeatBadges ?? []).map((b) => ({
        id: `repeat:${i}:${b.step}`,
        at: b.at,
        scenarios: s.steps.some(
          (step) => step.id === b.step && step.edges.includes(b.edge),
        )
          ? [i]
          : [],
      })),
    ),
  ];
}

function sameStructure(source: SourceMap | ResolvedMap, resolved: ResolvedMap) {
  for (const field of ["nodes", "edges"] as const)
    if (
      Object.keys(source[field]).sort().join() !==
      Object.keys(resolved[field]).sort().join()
    )
      throw new Error(
        `check: the resolved map has different ${field} from the source map`,
      );
  for (const [id, e] of Object.entries(source.edges)) {
    const r = resolved.edges[id];
    if (r.from !== e.from || r.to !== e.to)
      throw new Error(
        `check: edge “${id}” connects different nodes in the resolved map`,
      );
  }
}

/** Node step numbers intentionally sit on their box, but must not cover labels. */
export function nodeSteps(map: ResolvedMap, size: number): Drawn["nodeSteps"] {
  const inset = (2 * size) / TEXT;
  return map.scenarios.flatMap((scenario, i) => {
    const visits = new Map<string, number>();
    return !scenario.display.nodeBadges
      ? []
      : scenario.steps.flatMap((step) => {
          if (step.edges.length || !step.current.length) return [];
          const node = step.current[0],
            visit = visits.get(node) ?? 0;
          const [x, y, w] = map.nodes[node].box;
          visits.set(node, visit + 1);
          return [
            {
              id: `node-step:${i}:${step.id}`,
              scenario: i,
              node,
              at: [
                x + w - inset - visit * ((20 * size) / TEXT),
                y + inset,
              ] as Vec,
            },
          ];
        });
  });
}
