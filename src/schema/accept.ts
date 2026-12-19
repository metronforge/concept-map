import { ResolvedMapSchema } from "../schema.js";

/** Validate external input before computing even the initial frame. */
export function acceptResolvedMap(input: unknown) {
  return ResolvedMapSchema.parse(input);
}
