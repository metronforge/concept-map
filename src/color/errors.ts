import type { ColorReport } from "./types.js";

/** Invalid host input or a hard defect at the strict checker boundary. */
export class ColorError extends Error {
  constructor(
    message: string,
    public readonly path?: string,
    public readonly report?: ColorReport,
  ) {
    super(message);
    this.name = "ColorError";
  }
}
