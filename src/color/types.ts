import type { Vision } from "./vision.js";

/** Opaque host colours; the boundary accepts #rgb and #rrggbb only. */
export interface Theme {
  base: {
    bg: string;
    node: string;
    fg: string;
    mutedFg: string;
    border: string;
  };
  accent: string;
  layers: Record<string, string>;
  /** Icon colours by kind id. Omitted colours inherit the layer. */
  kinds?: Record<string, string>;
  ghost?: { text: string; line: string };
}

export interface ColorDefect {
  kind:
    "contrast" | "indistinct" | "ghostFloor" | "ghostOrder" | "tooManyLayers";
  severity: "hard" | "advice";
  path: string;
  values: Record<string, number | string>;
}

export interface ContrastMetric {
  path: string;
  background: string;
  ratio: number;
  minimum: number;
}

export interface PairMetric {
  path: string;
  other: string;
  distance: number;
  vision: Vision;
  distances: Record<Vision, number>;
}

export interface ColorReport {
  defects: ColorDefect[];
  metrics: { contrasts: ContrastMetric[]; pairs: PairMetric[] };
}
