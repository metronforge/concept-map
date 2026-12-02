import { generateTheme } from "./generate.js";
import { ColorError } from "./errors.js";
import type { Theme } from "./types.js";

export { checkColors } from "./check.js";
export { ColorError } from "./errors.js";
export type { Vision } from "./vision.js";
export type {
  Theme,
  ColorDefect,
  ColorReport,
  ContrastMetric,
  PairMetric,
} from "./types.js";

export interface PaletteOptions {
  fixed?: { light?: Record<string, string>; dark?: Record<string, string> };
  accentHue?: number;
  /** Exact host accents; their measured hues set the exclusion windows. */
  accent?: { light?: string; dark?: string };
}

export interface Palette {
  light: Theme;
  dark: Theme;
  toCss(selectors: { light: string; dark: string }): string;
}

function css(theme: Theme, selector: string): string {
  const props = {
    bg: theme.base.bg,
    node: theme.base.node,
    fg: theme.base.fg,
    "muted-fg": theme.base.mutedFg,
    border: theme.base.border,
    accent: theme.accent,
    ...Object.fromEntries(
      Object.entries(theme.layers).map(([id, hex]) => [`layer-${id}`, hex]),
    ),
  };
  return `${selector} {\n${Object.entries(props)
    .map(([key, hex]) => `  --cmap-${key}: ${hex};`)
    .join("\n")}\n}`;
}

/** Generate independent light and dark themes without changing host colours. */
export function palette(
  ids: readonly string[],
  options: PaletteOptions = {},
): Palette {
  if (
    new Set(ids).size !== ids.length ||
    ids.some((id) => !/^[A-Za-z][A-Za-z0-9_-]*$/.test(id))
  )
    throw new ColorError("Expected unique CSS-safe layer ids", "layers");
  const themes = Object.fromEntries(
    (["light", "dark"] as const).map((mode) => [
      mode,
      generateTheme(ids, mode, {
        fixed: options.fixed?.[mode],
        accentHue: options.accentHue,
        accent: options.accent?.[mode],
      }),
    ]),
  ) as { light: Theme; dark: Theme };
  return {
    ...themes,
    toCss: (selectors) =>
      css(themes.light, selectors.light) +
      "\n" +
      css(themes.dark, selectors.dark),
  };
}
