import { checkColors } from "./check.js";
import { generateTheme } from "./generate.js";
import { ColorError } from "./errors.js";
import type { Theme } from "./types.js";

export { checkColors };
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
  /** Icon colours checked against both node backgrounds. */
  kinds?: Theme["kinds"];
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

function properties(role: string, colors: Record<string, string> = {}) {
  return Object.fromEntries(
    Object.entries(colors).map(([id, hex]) => [`${role}-${id}`, hex]),
  );
}
function css(theme: Theme, selector: string): string {
  const props = {
    bg: theme.base.bg,
    node: theme.base.node,
    fg: theme.base.fg,
    "muted-fg": theme.base.mutedFg,
    border: theme.base.border,
    accent: theme.accent,
    ...properties("layer", theme.layers),
    ...properties("kind", theme.kinds),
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
    [...ids, ...Object.keys(options.kinds ?? {})].some(
      (id) => !/^[A-Za-z][A-Za-z0-9_-]*$/.test(id),
    )
  )
    throw new ColorError(
      "Expected unique CSS-safe layer ids and valid kind ids",
      "layers",
    );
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
  if (options.kinds)
    for (const theme of Object.values(themes)) {
      theme.kinds = { ...options.kinds };
      const report = checkColors(theme);
      if (report.defects.some((d) => d.path.startsWith("kinds.")))
        throw new ColorError("Icon contrast below 3:1", undefined, report);
    }
  return {
    ...themes,
    toCss: (selectors) =>
      css(themes.light, selectors.light) +
      "\n" +
      css(themes.dark, selectors.dark),
  };
}
