import type { Builder } from "./builder.js";

/** The filled disc of a state machine. No entity can have a name with a dash. */
export const startKind = {
  id: "start-mark",
  row: { label: "Start", shape: "initial" },
} as const;

export function startMark(builder: Builder, id: string, layer: string) {
  builder.node(id, "Start", layer);
  builder.nodes[id]!.kind = startKind.id;
  return id;
}
