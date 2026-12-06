export interface LabelSize {
  width: number;
  /** Text advance when glyph-ink width differs; used to anchor headings. */
  advance?: number;
  height: number;
  /** Rendered-font measurement or estimate; unmarked results are estimates. */
  provenance?: "measured" | "estimated";
  /** Text-box offsets relative to the baseline; omitted by font tables. */
  left?: number;
  ascent?: number;
  /** Painted halo outside the ink bounds, used when placing numbers. */
  padding?: number;
  /** Allowance for Euclidean boundary displacement, in map units; zero if omitted. */
  uncertainty?: number;
  /** Optional browser wrapping, measured as one centred text block. */
  wrap?: { lines: string[]; lineHeight: number };
}
export interface LabelStyle {
  fontSize: number;
  mono: boolean;
  letterSpacing?: number;
  /** Arrow identity when measuring text already present in a drawing. */
  edge?: string;
  /** Rendered heading identity: lane:<id> or frame:<id>. */
  heading?: string;
}
export type LabelMeasurer = (text: string, style: LabelStyle) => LabelSize;

/** Supplies text sizes in map units; browsers own font access. */
export interface Measurer {
  readonly name: string;
  measure: LabelMeasurer;
}
