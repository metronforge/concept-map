import type { SourceMap } from "../../schema.js";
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

/** Read ordinary own data without evaluating application accessors. The
 * internal shadow adapter requires non-observing descriptor inspection. */
function datum(input: object, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(input, key);
  if (!descriptor) return undefined;
  if (!Object.hasOwn(descriptor, "value")) throw missingMeasurement;
  return descriptor.value;
}

function metric(input: LabelSize, key: keyof LabelSize): number | undefined {
  const value = datum(input, key);
  if (
    value === undefined ||
    (typeof value === "number" && Number.isFinite(value))
  )
    return value;
  throw missingMeasurement;
}

function captureSize(size: LabelSize): LabelSize {
  const proto: unknown = Object.getPrototypeOf(size);
  if (proto !== Object.prototype && proto !== null) throw missingMeasurement;
  const width = metric(size, "width");
  const height = metric(size, "height");
  if (width === undefined || height === undefined) throw missingMeasurement;
  return Object.freeze({
    width,
    height,
    left: metric(size, "left"),
    ascent: metric(size, "ascent"),
    uncertainty: metric(size, "uncertainty"),
  });
}

export function captureSamples(measurer: Measurer, retain: ShadowStorage) {
  const samples = new Map<string, LabelSize>();
  return {
    record(text: string, style: LabelStyle, size: LabelSize) {
      retain.reserve(1);
      const id = styleKey(text, style);
      const captured = captureSize(size);
      const old = samples.get(id);
      if (
        old &&
        Object.entries(captured).some(
          ([field, value]) => old[field as keyof typeof captured] !== value,
        )
      )
        throw missingMeasurement;
      samples.set(id, captured);
    },
    replay(): Measurer {
      const name = datum(measurer, "name");
      if (typeof name !== "string") throw missingMeasurement;
      return {
        name,
        measure(text, style) {
          const size = samples.get(styleKey(text, style));
          if (!size) throw missingMeasurement;
          return size;
        },
      };
    },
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

/** The observer receives an already parsed map. Copy the owned hint arrays
 * without running the source validator again inside the lazy exact path. */
function snapshotSource(source: SourceMap): SourceMap {
  const hints = source.layout?.hints.map((hint) =>
    Object.freeze(
      Object.fromEntries(
        Object.entries(hint).map(([key, value]) => [
          key,
          Array.isArray(value) ? Object.freeze([...value]) : value,
        ]),
      ) as typeof hint,
    ),
  );
  const layout = hints && { hints };
  if (layout) {
    Object.freeze(hints);
    Object.freeze(layout);
  }
  return Object.freeze({
    ...source,
    layout,
    nodes: Object.freeze({ ...source.nodes }),
    edges: Object.freeze({ ...source.edges }),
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

function sourceSlots(source: SourceMap): number {
  return (
    (source.layout?.hints.length ?? 0) +
    Object.keys(source.nodes).length +
    Object.keys(source.edges).length +
    Object.keys(source.lanes).length
  );
}

export function freezeMeasurement(
  source: SourceMap,
  problem: LayoutProblem,
  replay: Measurer,
  label: string,
  widthEm: number | undefined,
  owner: ShadowStorage,
): MeasuredRevision {
  owner.reserve(4 * problem.nodes.length + 1 + sourceSlots(source));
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
