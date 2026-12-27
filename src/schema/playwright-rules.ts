import * as z from "zod/mini";

const name = z.string().check(z.refine((text) => Boolean(text.trim())));
export const draftRules = z.strictObject({
  hide: z.optional(z.array(name)),
  names: z.optional(z.record(name, name)),
  groups: z.optional(
    z.record(
      name,
      z.strictObject({
        box: name,
        events: z.array(name).check(z.minLength(1)),
      }),
    ),
  ),
});
export type DraftRules = z.infer<typeof draftRules>;
