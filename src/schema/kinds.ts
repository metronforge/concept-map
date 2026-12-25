import * as z from "zod/mini";
import { Id, record } from "./primitives.js";
import { parsePath } from "./path-syntax.js";

import { tableLimit } from "./table-limit.js";
function table<T extends z.core.$ZodType>(row: T) {
  return z.optional(
    record(row).check(
      z.refine(
        (rows) => Object.keys(rows).length <= tableLimit,
        `At most ${tableLimit} entries`,
      ),
    ),
  );
}
function validPath(path: string) {
  if (path.length > 2000) return false;
  try {
    return parsePath(path).every((s) => s.values.every(Number.isFinite));
  } catch {
    return false;
  }
}
export const Kinds = table(
  z.strictObject({
    label: z.string(),
    icon: z.optional(Id),
    shape: z.optional(
      z.enum([
        "box",
        "rounded",
        "circle",
        "diamond",
        "initial",
        "final",
        "bar",
      ]),
    ),
    color: z.optional(z.string().check(z.regex(/^#[0-9a-fA-F]{6}$/))),
  }),
);
export const EdgeKinds = table(
  z.strictObject({
    label: z.string(),
    color: z.optional(z.string().check(z.regex(/^#[0-9a-fA-F]{6}$/))),
    line: z.optional(z.enum(["solid", "dashed", "dotted"])),
  }),
);
export const Icons = table(
  z.strictObject({
    path: z
      .string()
      .check(z.maxLength(2000), z.refine(validPath, "Invalid icon path")),
  }),
);
