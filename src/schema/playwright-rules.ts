import * as z from "zod/mini";

const name = z.string().check(z.refine((text) => Boolean(text.trim())));
export const draftRules = z.strictObject({
  hide: z.optional(z.array(name)),
  names: z.optional(z.record(name, name)),
  groups: z.optional(
    z.record(
      name,
      z.strictObject({
        /** Not used since drafts show states. Older rule files have it. */
        box: z.optional(name),
        events: z.array(name).check(z.minLength(1)),
      }),
    ),
  ),
});
export type DraftRules = z.infer<typeof draftRules>;
