import type { SourceMap } from "../../schema.js";
import type { StatedHint } from "../types.js";
import type { ShadowStorage } from "./work.js";

type EdgeHint = Extract<StatedHint, { kind: "free" | "side" }>;

/** Required edge intent passes to placement/routing. It is no coordinate premise. */
export type SourceApplication = Readonly<
  Pick<EdgeHint, "path" | "edge"> & {
    from: string;
    to: string;
  } & (
      | { kind: "free" }
      | {
          kind: "side";
          end: "from" | "to";
          side: Extract<EdgeHint, { kind: "side" }>["side"];
        }
    )
>;

export function sourceApplication(
  map: SourceMap,
  hint: EdgeHint,
  owner: ShadowStorage,
): SourceApplication {
  owner.reserve(8);
  const edge = map.edges[hint.edge];
  if (!edge) throw new TypeError("Unmeasured application edge");
  const base = {
    path: hint.path,
    edge: hint.edge,
    from: edge.from,
    to: edge.to,
  };
  return Object.freeze(
    hint.kind === "free"
      ? { ...base, kind: "free" }
      : { ...base, kind: "side", end: hint.end, side: hint.side },
  );
}
