import {
  calloutAnchors,
  nodeStepAnchors,
  STEP_RADIUS,
  TEXT,
} from "../node-attachments.js";
import type { ResolvedMap, SourceMap } from "../../schema.js";
import type { LabelMeasurer } from "../types.js";
import { measured } from "../measured.js";
import { boundedPolylines } from "./paths.js";
import { requireFiniteDrawing } from "./finite-domain.js";
import type { Rect, Vec } from "./plane.js";
import { together, visibility, type When } from "./visibility.js";

export { TEXT } from "../node-attachments.js";

/** What a resolved map draws, as plain shapes. */
export interface Drawn {
  nodes: { id: string; box: Rect }[];
  edges: {
    id: string;
    from: string;
    to: string;
    lines: Vec[][];
    /** No point of the path is further than this from `lines`. */
    error: number;
  }[];
  labels: { id: string; box: Rect; uncertainty: number }[];
  steps: { id: string; at: Vec }[];
  /** Numbers of visits to a node, in a row along its top edge. */
  nodeSteps: { id: string; at: Vec; node: string }[];
  /** Callout markers, always painted at their node's top-left corner. */
  callouts: { id: string; at: Vec; radius: number }[];
  radius: number;
  /** A presentation state that paints both step numbers, if any. */
  together: (a: string, b: string) => When | undefined;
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
  const states = visibility(resolved);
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
        ...edgeLines(id, e.path),
      })),
      labels: labels(resolved, size, measure),
      steps: steps(resolved),
      nodeSteps: nodeSteps(resolved, size),
      callouts: calloutAnchors(resolved, size, boxesOf(resolved)).map(
        ({ id, at, radius }) => ({ id, at, radius }),
      ),
      radius: (STEP_RADIUS / TEXT) * size,
      together: (a: string, b: string) => together(resolved, states, a, b),
    },
    resolved.viewBox,
  );
}

function edgeLines(id: string, path: string) {
  try {
    return boundedPolylines(path);
  } catch (error) {
    throw new RangeError(`check: edge “${id}”: ${(error as Error).message}`);
  }
}

export function labels(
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
export function steps(resolved: ResolvedMap): Drawn["steps"] {
  return [
    ...Object.entries(resolved.edges).flatMap(([id, e]) =>
      e.badge ? [{ id: `step:${id}`, at: e.badge }] : [],
    ),
    ...resolved.scenarios.flatMap((s, i) =>
      (s.repeatBadges ?? []).map((b) => ({
        id: `repeat:${i}:${b.step}`,
        at: b.at,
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

/** Node step numbers retain their diagnostic ids and scenario order. */
export function nodeSteps(map: ResolvedMap, size: number): Drawn["nodeSteps"] {
  return nodeStepAnchors(map, size, boxesOf(map)).map(({ id, at, node }) => ({
    id,
    at,
    node,
  }));
}

const boxesOf = (map: ResolvedMap) =>
  Object.fromEntries(Object.entries(map.nodes).map(([id, n]) => [id, n.box]));
