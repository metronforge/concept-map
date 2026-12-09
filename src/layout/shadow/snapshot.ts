import type { SourceMap } from "../../schema.js";
import { LayoutHints } from "../../schema/hints.js";
import { placedNodeText } from "../measured-node-text.js";
import { occupiedNodeExtents } from "../occupied-extent.js";
import type { Measurer } from "../ports.js";
import type { LayoutProblem } from "../problem.js";
import type { LabelSize, LabelStyle, LayoutBox } from "../types.js";
import type { ShadowStorage } from "./work.js";

const styleKey = (text: string, style: LabelStyle) =>
  JSON.stringify([
    text,
    style.fontSize,
    style.mono,
    style.letterSpacing ?? 0,
    style.edge,
  ]);

export function captureSamples(measurer: Measurer, retain: ShadowStorage) {
  const samples = new Map<string, LabelSize>();
  const key = (text: string, style: LabelStyle) => styleKey(text, style);
  return {
    record(text: string, style: LabelStyle, size: LabelSize) {
      retain.reserve(1);
      const id = key(text, style);
      const { width, height, left, ascent, uncertainty } = size;
      const captured = { width, height, left, ascent, uncertainty };
      const old = samples.get(id);
      if (
        old &&
        Object.entries(captured).some(
          ([field, value]) => old[field as keyof typeof captured] !== value,
        )
      )
        throw missingMeasurement;
      samples.set(id, Object.freeze(captured));
    },
    replay: {
      name: measurer.name,
      measure(text, style) {
        const size = samples.get(key(text, style));
        if (!size) throw missingMeasurement;
        return size;
      },
    } satisfies Measurer,
  };
}

export const missingMeasurement = Object.freeze({
  kind: "missing-measurement",
});

export interface MeasuredNode {
  readonly id: string;
  readonly attachment: readonly [number, number];
  readonly occupied: readonly [number, number, number, number];
}

export interface MeasuredRevision {
  readonly label: string;
  readonly measurer: string;
  readonly widthEm: number | undefined;
  readonly nodes: readonly MeasuredNode[];
}

function snapshotSource(source: SourceMap): SourceMap {
  const layout = LayoutHints.parse(source.layout);
  for (const hint of layout?.hints ?? []) {
    for (const value of Object.values(hint))
      if (Array.isArray(value)) Object.freeze(value);
    Object.freeze(hint);
  }
  if (layout) {
    Object.freeze(layout.hints);
    Object.freeze(layout);
  }
  return Object.freeze({
    ...source,
    layout,
    lanes: Object.freeze({ ...source.lanes }),
  });
}

const sources = new WeakMap<MeasuredRevision, SourceMap>();

export function sourceOfMeasurement(measurement: MeasuredRevision): SourceMap {
  const source = sources.get(measurement);
  if (!source) throw new TypeError("Expected an issued measured revision");
  return source;
}

function attachmentBoxes(problem: LayoutProblem): Record<string, LayoutBox> {
  return Object.fromEntries(
    problem.nodes.map(({ id, width, height }) => [id, [0, 0, width, height]]),
  );
}

export const unsafeMeasurement = Object.freeze({ kind: "unsafe-measurement" });

// Legacy stated rows form products with k,n <= 64 in binary64. Bound
// measured tick magnitudes before that compiler and check each output term.
function checkSize(value: number) {
  if (
    !Number.isFinite(value) ||
    value <= 0 ||
    !Number.isSafeInteger(Math.ceil(value * 64) * 128)
  )
    throw unsafeMeasurement;
}

export function freezeMeasurement(
  source: SourceMap,
  problem: LayoutProblem,
  replay: Measurer,
  label: string,
  widthEm: number | undefined,
  owner: ShadowStorage,
): MeasuredRevision {
  owner.reserve(
    4 * problem.nodes.length + 1 + (source.layout?.hints.length ?? 0),
  );
  const facts = snapshotSource(source);
  for (const { width, height } of problem.nodes) {
    checkSize(width);
    checkSize(height);
  }
  const boxes = attachmentBoxes(problem);
  const occupied = occupiedNodeExtents(
    source,
    10.5,
    boxes,
    placedNodeText(source, boxes, replay),
  );
  const nodes = problem.nodes.map(({ id, width, height }) =>
    Object.freeze({
      id,
      attachment: Object.freeze([width, height] as const),
      occupied: Object.freeze(occupied[id]!.box),
    }),
  );
  const revision = Object.freeze({
    label,
    measurer: replay.name,
    widthEm,
    nodes: Object.freeze(nodes),
  });
  sources.set(revision, facts);
  return revision;
}
