import { ColorError } from "./errors.js";
import type { Triple } from "./space.js";
import type { Theme } from "./types.js";

export function parseHex(value: unknown, path: string): Triple {
  if (
    typeof value !== "string" ||
    !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value) ||
    (value.length !== 4 && value.length !== 7)
  )
    throw new ColorError(`Expected #rgb or #rrggbb at ${path}`, path);
  const hex =
    value.length === 4
      ? [...value.slice(1)].map((c) => c + c).join("")
      : value.slice(1);
  return [0, 2, 4].map(
    (i) => parseInt(hex.slice(i, i + 2), 16) / 255,
  ) as unknown as Triple;
}

export type Colors = Map<string, Triple>;

export function parseTheme(theme: Theme): Colors {
  if (!theme || typeof theme !== "object" || Array.isArray(theme)) {
    throw new ColorError("Expected a theme object at theme", "theme");
  }
  const colors: Colors = new Map();
  for (const key of ["bg", "node", "fg", "mutedFg", "border"] as const) {
    colors.set(`base.${key}`, parseHex(theme.base?.[key], `base.${key}`));
  }
  colors.set("accent", parseHex(theme.accent, "accent"));
  if (
    !theme.layers ||
    typeof theme.layers !== "object" ||
    Array.isArray(theme.layers)
  ) {
    throw new ColorError("Expected a colour record at layers", "layers");
  }
  for (const group of ["layers", "kinds"] as const) {
    for (const [id, hex] of Object.entries(theme[group] ?? {})) {
      const path = `${group}.${id}`;
      colors.set(path, parseHex(hex, path));
    }
  }
  if (theme.ghost !== undefined) {
    for (const key of ["text", "line"] as const) {
      colors.set(`ghost.${key}`, parseHex(theme.ghost?.[key], `ghost.${key}`));
    }
  }
  return colors;
}
