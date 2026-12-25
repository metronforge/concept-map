import { mark } from "./outline.js";
// Stroke paths on a 24-unit grid.
export const icons: Record<string, string> = {
  database:
    "M4.5 6c0-1.7 3.4-3 7.5-3s7.5 1.3 7.5 3-3.4 3-7.5 3-7.5-1.3-7.5-3ZM4.5 6v12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3",
  cloud: "M7 18.5a4.5 4.5 0 0 1-.5-8.97A6 6 0 0 1 18 10.5a4 4 0 0 1-.5 8Z",
  service:
    "M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9ZM12 12l7.8-4.5M12 12v9M12 12L4.2 7.5",
  server: "M4 4h16v6.5H4ZM4 13.5h16V20H4ZM7.5 7.25h.01M7.5 16.75h.01",
  script: "M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14",
  queue: "M3 7h4.5v10H3ZM9.75 7h4.5v10h-4.5ZM16.5 7H21v10h-4.5Z",
  user: "M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c.6-4 3.6-6 7.5-6s6.9 2 7.5 6",
  browser: "M3 5.5h18v13H3ZM3 9.5h18M6 7.5h.01M8.5 7.5h.01",
  file: "M6 3h8l4.5 4.5V21H6ZM14 3v4.5h4.5M9 12.5h6M9 16h6",
  message: "M3.5 5h17v11.5H10L5.5 20v-3.5h-2Z",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3.5 2",
  lock: "M5.5 11h13v9.5h-13ZM8 11V7.5a4 4 0 0 1 8 0V11",
};

type EdgeKinds = {
  edges: Record<string, { kind?: string }>;
  edgeKinds?: Record<string, unknown>;
};
type NameIssue = (path: string[], message: string) => void;

export function edgeKindReferences(map: EdgeKinds, error: NameIssue) {
  for (const [id, { kind }] of Object.entries(map.edges))
    if (kind !== undefined && !Object.hasOwn(map.edgeKinds ?? {}, kind))
      error(["edges", id, "kind"], `Unknown kind: ${kind}`);
}

export function kindReferences(
  map: {
    nodes: Record<string, { kind?: string }>;
    kinds?: Record<string, { icon?: string; shape?: string }>;
    icons?: Record<string, unknown>;
  } & EdgeKinds,
  error: NameIssue = (path, message) => {
    throw new Error(path.join(".") + ": " + message);
  },
) {
  for (const [id, { icon }] of Object.entries(map.kinds ?? {})) {
    if (icon && mark(map.kinds?.[id].shape))
      error(["kinds", id, "icon"], "State marks cannot have icons");
    if (
      icon &&
      !Object.hasOwn(map.icons ?? {}, icon) &&
      !Object.hasOwn(icons, icon)
    )
      error(["kinds", id, "icon"], `Unknown icon: ${icon}`);
  }
  for (const [id, { kind }] of Object.entries(map.nodes))
    if (kind && !Object.hasOwn(map.kinds ?? {}, kind))
      error(["nodes", id, "kind"], `Unknown kind: ${kind}`);
  edgeKindReferences(map, error);
}
