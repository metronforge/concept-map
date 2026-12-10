import type { SourceMap } from "../../schema.js";
import { hintPaths } from "../hints.js";

function snapshotNodes(source: SourceMap) {
  if (!Object.keys(source.lanes).length) return { ...source.nodes };
  return Object.fromEntries(
    Object.entries(source.nodes).map(([id, node]) => [
      id,
      Object.freeze({ ...node }),
    ]),
  );
}

/** The observer receives an already parsed map. Copy the owned hint arrays
 * without running the source validator again inside the lazy exact path. */
export function snapshotSource(source: SourceMap): SourceMap {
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
  const copy = {
    ...source,
    layout,
    nodes: Object.freeze(snapshotNodes(source)),
    edges: Object.freeze({ ...source.edges }),
    lanes: Object.freeze({ ...source.lanes }),
  };
  // A responsive retry retains the original source path at each surviving index.
  const paths = (source as SourceMap & { [hintPaths]?: readonly string[] })[
    hintPaths
  ];
  if (paths)
    Object.defineProperty(copy, hintPaths, {
      value: Object.freeze([...paths]),
    });
  return Object.freeze(copy);
}
